import {randomUUID} from 'node:crypto';
import type {PoolClient} from 'pg';
import {demand} from '../api/errors.js';
import {requireCapability,type Membership} from '../infrastructure/database.js';
import type {OpenAIConfig} from '../integrations/ai.js';
import {cowriterConfig} from '../integrations/cowriter.js';
import {maxGeminiVideoSeconds,youtubeAnalysisConfig,youtubeAnalysisCacheSignature} from '../integrations/gemini-youtube-analysis.js';
import {encryptToken} from '../integrations/planning-center.js';
import {extractYoutubeUrls,normalizeYoutubeUrl,youtubeWatchUrl} from '../integrations/youtube-source.js';
import {maxVideoSeconds,parseTimestampedTranscript,transcriptAnalysisVersion,type VideoAnalysis} from '../integrations/video-transcript-analysis.js';
import {audit,loadAggregate,requireEditor} from './editorial.js';
import {hash} from './revisions.js';
import {assertVideoUseAuthorized,videoUseAuthorized} from './video-use-policy.js';

export {extractYoutubeUrls,normalizeYoutubeUrl};
export type VideoSourceRole='primary'|'supplemental';
export type VideoAnalysisMode='transcript'|'youtube';
export type YouTubeAnalysisRuntime=typeof youtubeAnalysisConfig;
export type VideoSourceStatus='validating'|'available'|'queued'|'analyzing'|'ready'|'failed'|'cancelled'|'unavailable';
export interface VideoSource {
  id:string; studyId:string|null; role:VideoSourceRole; videoId:string; url:string; title:string|null; channel:string|null;
  durationSeconds:number|null; thumbnailUrl:string|null; publishedAt:string|null; metadataCheckedAt:string|null;
  status:VideoSourceStatus; message:string|null; playbackAvailable:boolean; analysis:VideoAnalysis|null; jobId:string|null;
  youtubeAnalysisEligible:boolean; analysisMode:VideoAnalysisMode|null;
}
export interface VideoSourceRow {
  church_id:string; id:string; actor_id:string; study_id:string|null; role:VideoSourceRole; video_id:string; title:string|null; channel:string|null;
  duration_seconds:number|null; thumbnail_url:string|null; published_at:Date|null; metadata_checked_at:Date|null; playback_available:boolean;
  status:VideoSourceStatus; message:string|null; analysis:VideoAnalysis|null; analysis_key:string|null; analysis_expires_at:Date|null; job_id?:string|null;
  youtube_visibility:'public'|'unlisted'|null; latest_analysis_mode:VideoAnalysisMode|null;
}

export const videoSourcesEnabled = () => process.env.STUDY_VIDEO_ENABLED==='true';
export const youtubeMetadataKey = () => process.env.EXTERNAL_SERVICES_ENABLED==='true' ? process.env.STUDY_YOUTUBE_DATA_API_KEY : undefined;
export const videoTranscriptKey = () => process.env.STUDY_VIDEO_TRANSCRIPT_KEY;
export const videoTranscriptBinding = (churchId:string,jobId:string) => `study-video:${churchId}:${jobId}`;
export function videoTranscriptAnalysisConfigured(runtime:()=>OpenAIConfig=cowriterConfig) {
  if(process.env.STUDY_VIDEO_TRANSCRIPT_ENABLED!=='true'||!videoTranscriptKey())return false;
  try{return Boolean(runtime().model);}catch{return false;}
}

export function youtubeAnalysisConfigured(runtime:YouTubeAnalysisRuntime=youtubeAnalysisConfig) {
  if(!videoSourcesEnabled()||process.env.STUDY_VIDEO_YOUTUBE_ANALYSIS_ENABLED!=='true')return false;
  try{return Boolean(runtime());}catch{return false;}
}

function sourceView(row:VideoSourceRow):VideoSource {
  const fresh=Date.now()-Number(row.metadata_checked_at)<14*86400_000;
  const analysis=row.analysis_expires_at && row.analysis_expires_at.getTime()>Date.now()?row.analysis:null;
  return {id:row.id,studyId:row.study_id,role:row.role,videoId:row.video_id,url:youtubeWatchUrl(row.video_id),title:fresh?row.title:null,channel:fresh?row.channel:null,
    durationSeconds:fresh?row.duration_seconds:null,thumbnailUrl:fresh?row.thumbnail_url:null,publishedAt:fresh?row.published_at?.toISOString()??null:null,metadataCheckedAt:row.metadata_checked_at?.toISOString()??null,
    status:!fresh&&['ready','available'].includes(row.status)?'unavailable':row.status==='ready'&&!analysis?'available':row.status,
    message:!fresh&&['ready','available'].includes(row.status)?'Video details expired. Retry to verify availability.':row.message,
    playbackAvailable:fresh&&row.playback_available,analysis:fresh&&row.playback_available?analysis:null,jobId:row.job_id??null,
    youtubeAnalysisEligible:fresh&&row.playback_available&&row.youtube_visibility==='public'&&!!row.duration_seconds&&row.duration_seconds<=Math.min(videoProcessingLimits().durationSeconds,maxGeminiVideoSeconds),
    analysisMode:analysis?.provenance==='youtube_gemini'?'youtube':analysis?'transcript':row.latest_analysis_mode??null};
}

async function authorizedSourceViews(client:PoolClient,churchId:string,rows:VideoSourceRow[]) {
  const views=rows.map(sourceView);
  if(views.some(source=>source.analysis?.provenance==='youtube_gemini')&&!await videoUseAuthorized(client,churchId,'direct_analysis')){
    for(const source of views) if(source.analysis?.provenance==='youtube_gemini'){
      source.analysis=null;
      if(source.status==='ready')source.status='available';
      source.message='Church authorization for direct YouTube analysis is required to use these recommendations.';
    }
  }
  return views;
}

const latestJob=`(SELECT j.id FROM study_video_jobs j WHERE j.church_id=s.church_id AND j.source_id=s.id ORDER BY (j.state IN ('queued','running')) DESC,j.created_at DESC,j.id DESC LIMIT 1) AS job_id,
  (SELECT COALESCE(j.analysis_mode,'transcript') FROM study_video_jobs j WHERE j.church_id=s.church_id AND j.source_id=s.id AND j.kind='analysis' ORDER BY j.created_at DESC,j.id DESC LIMIT 1) AS latest_analysis_mode`;

async function authorizeScope(client:PoolClient,member:Membership,churchId:string,studyId:string|null,editing=false) {
  requireCapability(member,'content:edit');
  if(studyId){
    const aggregate=await loadAggregate(client,churchId,studyId,'content',editing);
    await requireEditor(client,aggregate,member);
    if(editing)demand(['draft','changes_requested'].includes(aggregate.status)&&!aggregate.live_publication_id,409,'study_not_editable','Open an editable study draft to change its sources.');
  }
}

async function scopedRow(client:PoolClient,churchId:string,member:Membership,sourceId:string,editing=false,expectedStudyId?:string) {
  requireCapability(member,'content:edit');
  const visibility=await client.query('SELECT study_id,actor_id FROM study_video_sources WHERE church_id=$1 AND id=$2 AND removed_at IS NULL',[churchId,sourceId]);
  const scope=visibility.rows[0] as Pick<VideoSourceRow,'study_id'|'actor_id'>|undefined;
  demand(scope&&(scope.study_id||scope.actor_id===member.userId)&&(!expectedStudyId||scope.study_id===expectedStudyId),404,'video_source_not_found','Video source not found.');
  await authorizeScope(client,member,churchId,scope.study_id,editing);
  const row=(await client.query(`SELECT s.*,${latestJob} FROM study_video_sources s WHERE s.church_id=$1 AND s.id=$2 AND removed_at IS NULL ${editing?'FOR UPDATE OF s':''}`,[churchId,sourceId])).rows[0] as VideoSourceRow|undefined;
  demand(row,404,'video_source_not_found','Video source not found.');
  return row;
}

export async function getVideoSource(client:PoolClient,churchId:string,member:Membership,sourceId:string,expectedStudyId?:string):Promise<VideoSource> {
  const [source]=await authorizedSourceViews(client,churchId,[await scopedRow(client,churchId,member,sourceId,false,expectedStudyId)]);
  return source!;
}

// The editorial lifecycle has already authorized the aggregate and locked its head before using this lookup.
export async function studyVideoSource(client:PoolClient,churchId:string,studyId:string,sourceId:string):Promise<VideoSource> {
  const row=(await client.query(`SELECT s.*,${latestJob} FROM study_video_sources s WHERE s.church_id=$1 AND s.study_id=$2 AND s.id=$3 AND removed_at IS NULL FOR SHARE OF s`,[churchId,studyId,sourceId])).rows[0] as VideoSourceRow|undefined;
  demand(row,404,'video_source_not_found','This video source does not belong to the study.');
  const [source]=await authorizedSourceViews(client,churchId,[row]);
  return source!;
}

export async function listVideoSources(client:PoolClient,churchId:string,member:Membership,studyId?:string):Promise<VideoSource[]> {
  await authorizeScope(client,member,churchId,studyId??null);
  const rows=(await client.query(`SELECT s.*,${latestJob} FROM study_video_sources s WHERE s.church_id=$1 AND s.removed_at IS NULL AND (($2::uuid IS NOT NULL AND s.study_id=$2) OR ($2 IS NULL AND s.study_id IS NULL AND s.actor_id=$3)) ORDER BY s.created_at,s.id`,[churchId,studyId??null,member.userId])).rows as VideoSourceRow[];
  return authorizedSourceViews(client,churchId,rows);
}

async function lockTenant(client:PoolClient,churchId:string) {
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`study-video:${churchId}`]);
}

function setting(value:string|undefined,fallback:number,max:number) {
  const parsed=Number(value);
  return Number.isSafeInteger(parsed)&&parsed>=1&&parsed<=max?parsed:fallback;
}
export const videoProcessingLimits=()=>({
  sourcesPerScope:setting(process.env.STUDY_VIDEO_MAX_SOURCES,8,16),
  analysisPerDay:setting(process.env.STUDY_VIDEO_DAILY_ANALYSES,8,30),
  youtubeAttemptsPerDay:setting(process.env.STUDY_VIDEO_DAILY_YOUTUBE_ANALYSES,3,10),
  metadataPerDay:setting(process.env.STUDY_VIDEO_DAILY_METADATA,40,200),
  pendingPerChurch:setting(process.env.STUDY_VIDEO_MAX_PENDING,16,50),
  durationSeconds:setting(process.env.STUDY_VIDEO_MAX_DURATION_SECONDS,maxVideoSeconds,maxVideoSeconds),
});

export async function youtubeAttemptsToday(client:PoolClient,churchId:string,includeQueued=false) {
  const {count}=(await client.query(`SELECT COALESCE(sum(CASE WHEN $2::boolean AND state='queued' THEN attempts+1 ELSE attempts END),0)::int AS count
    FROM study_video_jobs WHERE church_id=$1 AND analysis_mode='youtube' AND updated_at>=now()-interval '24 hours'`,[churchId,includeQueued])).rows[0];
  return Number(count);
}
async function enforceQueueLimit(client:PoolClient,churchId:string,kind:'metadata'|'analysis') {
  const amount=(await client.query("SELECT count(*) FILTER (WHERE kind=$2 AND created_at>=now()-interval '24 hours')::int AS recent,count(*) FILTER (WHERE state IN ('queued','running'))::int AS pending FROM study_video_jobs WHERE church_id=$1",[churchId,kind])).rows[0];
  const limits=videoProcessingLimits();
  demand(amount.recent<(kind==='analysis'?limits.analysisPerDay:limits.metadataPerDay)&&amount.pending<limits.pendingPerChurch,429,'video_job_limit','This church has reached its video processing limit. Try again after jobs finish or tomorrow.');
}

export async function registerVideoSource(client:PoolClient,churchId:string,member:Membership,input:{url:string;role:VideoSourceRole;studyId?:string}):Promise<VideoSource> {
  demand(videoSourcesEnabled(),503,'video_sources_disabled','YouTube sources are unavailable in this environment.');
  const videoId=normalizeYoutubeUrl(input.url);
  demand(videoId,422,'invalid_youtube_url','Enter a supported HTTPS YouTube video URL.');
  await authorizeScope(client,member,churchId,input.studyId??null,true);
  await lockTenant(client,churchId);
  const current=await listVideoSources(client,churchId,member,input.studyId);
  const prior=current.find(source=>source.videoId===videoId);
  if(prior)return prior;
  const maximum=videoProcessingLimits().sourcesPerScope;
  demand(current.length<maximum,422,'video_source_limit',`You can attach up to ${maximum} YouTube sources here.`);
  await enforceQueueLimit(client,churchId,'metadata');
  const id=randomUUID();
  await client.query("INSERT INTO study_video_sources(church_id,id,actor_id,study_id,video_id,role,status) VALUES($1,$2,$3,$4,$5,$6,'validating')",[churchId,id,member.userId,input.studyId??null,videoId,input.role]);
  await client.query("INSERT INTO study_video_jobs(church_id,id,source_id,actor_id,kind,state) VALUES($1,$2,$3,$4,'metadata','queued')",[churchId,randomUUID(),id,member.userId]);
  await audit(client,churchId,member.userId,'video_source.registered',id);
  return getVideoSource(client,churchId,member,id);
}

export async function bindVideoSourceToStudy(client:PoolClient,churchId:string,member:Membership,sourceId:string,studyId:string):Promise<VideoSource> {
  const source=await scopedRow(client,churchId,member,sourceId);
  const original=(await authorizedSourceViews(client,churchId,[source]))[0]!;
  if(source.study_id===studyId)return original;
  demand(original.playbackAvailable,409,'video_source_unavailable','Verify the video before adding it to the study.');
  await authorizeScope(client,member,churchId,studyId,true);
  if(original.analysis?.provenance==='youtube_gemini')await assertVideoUseAuthorized(client,churchId,'direct_analysis');
  await lockTenant(client,churchId);
  const existing=await listVideoSources(client,churchId,member,studyId);
  const prior=existing.find(video=>video.videoId===source.video_id);
  if(prior){
    if(original.analysis&&!prior.analysis){
      await client.query("UPDATE study_video_sources SET analysis=$3,analysis_key=$4,analysis_expires_at=$5,status='ready',updated_at=now() WHERE church_id=$1 AND id=$2 AND playback_available AND duration_seconds=$6 AND status NOT IN ('queued','analyzing')",[churchId,prior.id,JSON.stringify(original.analysis),source.analysis_key,source.analysis_expires_at,original.durationSeconds]);
      return getVideoSource(client,churchId,member,prior.id,studyId);
    }
    return prior;
  }
  const maximum=videoProcessingLimits().sourcesPerScope;
  demand(existing.length<maximum,422,'video_source_limit',`You can attach up to ${maximum} YouTube sources to one study.`);
  const id=randomUUID();
  await client.query('INSERT INTO study_video_sources(church_id,id,actor_id,study_id,video_id,role,title,channel,duration_seconds,thumbnail_url,published_at,metadata_checked_at,playback_available,status,analysis,analysis_key,analysis_expires_at,youtube_visibility) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,true,$13,$14,$15,$16,$17)',[churchId,id,member.userId,studyId,source.video_id,source.role,source.title,source.channel,source.duration_seconds,source.thumbnail_url,source.published_at,source.metadata_checked_at,original.analysis?'ready':'available',original.analysis?JSON.stringify(original.analysis):null,original.analysis?source.analysis_key:null,original.analysis?source.analysis_expires_at:null,source.youtube_visibility]);
  return getVideoSource(client,churchId,member,id,studyId);
}

export async function updateVideoSourceRole(client:PoolClient,churchId:string,member:Membership,sourceId:string,role:VideoSourceRole) {
  await scopedRow(client,churchId,member,sourceId,true);
  await client.query('UPDATE study_video_sources SET role=$3,updated_at=now() WHERE church_id=$1 AND id=$2',[churchId,sourceId,role]);
  await audit(client,churchId,member.userId,'video_source.role_changed',sourceId,{role});
  return getVideoSource(client,churchId,member,sourceId);
}

async function queueAnalysisJob(client:PoolClient,churchId:string,member:Membership,source:VideoSource,analysisKey:string,input:{mode:'youtube';reanalyze?:boolean}|{mode:'transcript';transcript:string;key:string}) {
  const sourceId=source.id;
  await lockTenant(client,churchId);
  const active=(await client.query("SELECT analysis_key FROM study_video_jobs WHERE church_id=$1 AND source_id=$2 AND state IN ('queued','running')",[churchId,sourceId])).rows[0];
  if(active){
    demand(active.analysis_key===analysisKey,409,'video_job_running','Wait for processing to finish or cancel it before starting a different analysis.');
    return source;
  }
  const cached=input.mode==='youtube'&&input.reanalyze ? undefined : (await client.query('SELECT analysis,analysis_expires_at FROM study_video_sources WHERE church_id=$1 AND video_id=$2 AND actor_id=$3 AND (study_id IS NULL OR id=$4) AND analysis_key=$5 AND analysis_expires_at>now() AND analysis IS NOT NULL AND removed_at IS NULL ORDER BY analysis_expires_at DESC LIMIT 1',[churchId,source.videoId,member.userId,sourceId,analysisKey])).rows[0];
  if(cached){
    await client.query("UPDATE study_video_sources SET analysis=$3,analysis_key=$4,analysis_expires_at=$5,status='ready',message=NULL,updated_at=now() WHERE church_id=$1 AND id=$2",[churchId,sourceId,JSON.stringify(cached.analysis),analysisKey,cached.analysis_expires_at]);
    await audit(client,churchId,member.userId,'video_source.analysis_reused',sourceId,{mode:input.mode});
  }else{
    await enforceQueueLimit(client,churchId,'analysis');
    if(input.mode==='youtube')demand(await youtubeAttemptsToday(client,churchId,true)<videoProcessingLimits().youtubeAttemptsPerDay,429,'youtube_analysis_daily_limit','This church has reached its daily direct YouTube analysis limit. Try again tomorrow.');
    const jobId=randomUUID();
    const ciphertext=input.mode==='transcript'?encryptToken(input.transcript,videoTranscriptBinding(churchId,jobId),input.key):null;
    await client.query(`INSERT INTO study_video_jobs(church_id,id,source_id,actor_id,kind,state,analysis_mode,transcript_ciphertext,transcript_expires_at,analysis_key,rights_confirmed_at)
      VALUES($1,$2,$3,$4,'analysis','queued',$5,$6,CASE WHEN $5='transcript' THEN now()+interval '24 hours' END,$7,now())`,[churchId,jobId,sourceId,member.userId,input.mode,ciphertext,analysisKey]);
    await client.query("UPDATE study_video_sources SET status='queued',message=NULL,analysis=NULL,analysis_key=NULL,analysis_expires_at=NULL,updated_at=now() WHERE church_id=$1 AND id=$2",[churchId,sourceId]);
    await audit(client,churchId,member.userId,'video_source.analysis_queued',sourceId,{mode:input.mode});
  }
  return getVideoSource(client,churchId,member,sourceId);
}

export async function queueVideoAnalysis(client:PoolClient,churchId:string,member:Membership,sourceId:string,transcript:string,runtime:()=>OpenAIConfig=cowriterConfig) {
  requireCapability(member,'ai:use');
  demand(videoSourcesEnabled()&&process.env.STUDY_VIDEO_TRANSCRIPT_ENABLED==='true',503,'video_analysis_disabled','Authorized transcript analysis is unavailable in this environment.');
  const provider=runtime();
  const key=videoTranscriptKey();
  demand(key,503,'video_transcript_storage_disabled','Secure transcript processing is unavailable in this environment.');
  const source=sourceView(await scopedRow(client,churchId,member,sourceId,true));
  demand(source.playbackAvailable&&source.durationSeconds,409,'video_unavailable','Confirm that the video is eligible for embedding before analyzing it.');
  const maximum=videoProcessingLimits().durationSeconds;
  demand(source.durationSeconds<=maximum,422,'video_duration_limit',`Video analysis supports recordings up to ${Math.floor(maximum/60)} minutes.`);
  const cues=parseTimestampedTranscript(transcript,source.durationSeconds);
  const analysisKey=hash(JSON.stringify([transcriptAnalysisVersion,provider.baseUrl,provider.model,source.durationSeconds,cues]));
  return queueAnalysisJob(client,churchId,member,source,analysisKey,{mode:'transcript',transcript,key});
}

export function youtubeJobAnalysisKey(provider:NonNullable<ReturnType<YouTubeAnalysisRuntime>>,videoId:string,durationSeconds:number) {
  return hash(JSON.stringify([youtubeAnalysisCacheSignature(provider),videoId,durationSeconds]));
}

export async function queueYoutubeAnalysis(client:PoolClient,churchId:string,member:Membership,sourceId:string,rightsConfirmed:true,runtime:YouTubeAnalysisRuntime=youtubeAnalysisConfig,reanalyze=false) {
  requireCapability(member,'ai:use');
  demand(rightsConfirmed===true,422,'video_rights_required','Confirm that you have permission to process this recording.');
  demand(videoSourcesEnabled()&&process.env.STUDY_VIDEO_YOUTUBE_ANALYSIS_ENABLED==='true',503,'youtube_analysis_disabled','Direct YouTube analysis is unavailable in this environment.');
  const provider=runtime();
  demand(provider,503,'youtube_analysis_disabled','Direct YouTube analysis is unavailable in this environment.');
  const row=await scopedRow(client,churchId,member,sourceId,true);
  const source=sourceView(row);
  await assertVideoUseAuthorized(client,churchId,'direct_analysis');
  demand(source.playbackAvailable&&source.durationSeconds&&row.youtube_visibility==='public',409,'youtube_analysis_ineligible','Direct analysis requires a verified public recording that permits embedded playback.');
  const maximum=Math.min(videoProcessingLimits().durationSeconds,maxGeminiVideoSeconds);
  demand(source.durationSeconds<=maximum,422,'video_duration_limit',`Direct analysis supports recordings up to ${Math.floor(maximum/60)} minutes.`);
  return queueAnalysisJob(client,churchId,member,source,youtubeJobAnalysisKey(provider,source.videoId,source.durationSeconds),{mode:'youtube',reanalyze:reanalyze&&source.status==='ready'&&!source.analysis?.candidates.some(candidate=>candidate.contextComplete!==false)});
}

export async function cancelVideoJob(client:PoolClient,churchId:string,member:Membership,sourceId:string) {
  await scopedRow(client,churchId,member,sourceId,true);
  const cancelled=await client.query("UPDATE study_video_jobs SET state='cancelled',lease_until=NULL,transcript_ciphertext=NULL,transcript_expires_at=NULL,updated_at=now() WHERE church_id=$1 AND source_id=$2 AND state IN ('queued','running')",[churchId,sourceId]);
  if(cancelled.rowCount)await client.query("UPDATE study_video_sources SET status='cancelled',message='Processing stopped.',updated_at=now() WHERE church_id=$1 AND id=$2",[churchId,sourceId]);
  return getVideoSource(client,churchId,member,sourceId);
}

export async function retryVideoJob(client:PoolClient,churchId:string,member:Membership,sourceId:string,youtubeRuntime:YouTubeAnalysisRuntime=youtubeAnalysisConfig) {
  demand(videoSourcesEnabled(),503,'video_sources_disabled','YouTube sources are unavailable in this environment.');
  const source=await scopedRow(client,churchId,member,sourceId,true);
  if(source.status==='queued'||source.status==='analyzing'||source.status==='validating')return sourceView(source);
  const view=sourceView(source);
  demand(['failed','cancelled','unavailable'].includes(view.status),409,'video_retry_unavailable','This source has no interrupted work to retry.');
  const job=(await client.query('SELECT * FROM study_video_jobs WHERE church_id=$1 AND id=$2 AND source_id=$3',[churchId,source.job_id,sourceId])).rows[0];
  if((view.status==='unavailable'&&(!job||job.state==='complete'))||job?.code==='video_source_changed'){
    await lockTenant(client,churchId);
    await enforceQueueLimit(client,churchId,'metadata');
    await client.query("INSERT INTO study_video_jobs(church_id,id,source_id,actor_id,kind,state) VALUES($1,$2,$3,$4,'metadata','queued')",[churchId,randomUUID(),sourceId,member.userId]);
    await client.query("UPDATE study_video_sources SET status='validating',message=NULL,updated_at=now() WHERE church_id=$1 AND id=$2",[churchId,sourceId]);
    return getVideoSource(client,churchId,member,sourceId);
  }
  demand(job&&job.attempts<3,409,'video_retry_unavailable','Retry limit reached. Review the source and start a new analysis if appropriate.');
  if(job.kind==='analysis'){
    requireCapability(member,'ai:use');
    if(job.analysis_mode==='youtube'){
      demand(job.actor_id===member.userId&&job.rights_confirmed_at,409,'video_rights_required','Confirm that you have permission to analyze this recording.');
      const provider=process.env.STUDY_VIDEO_YOUTUBE_ANALYSIS_ENABLED==='true'&&youtubeRuntime();
      demand(provider,503,'youtube_analysis_disabled','Direct YouTube analysis is unavailable in this environment.');
      await assertVideoUseAuthorized(client,churchId,'direct_analysis');
      await lockTenant(client,churchId);
      demand(await youtubeAttemptsToday(client,churchId,true)<videoProcessingLimits().youtubeAttemptsPerDay,429,'youtube_analysis_daily_limit','This church has reached its daily direct YouTube analysis limit. Try again tomorrow.');
      demand(view.youtubeAnalysisEligible&&view.durationSeconds,409,'youtube_analysis_ineligible','Direct analysis requires a verified public recording that permits embedded playback.');
      demand(job.analysis_key===youtubeJobAnalysisKey(provider,view.videoId,view.durationSeconds),409,'youtube_analysis_configuration_changed','Direct analysis configuration changed. Start a new analysis to use the current provider.');
    }else{
      demand(process.env.STUDY_VIDEO_TRANSCRIPT_ENABLED==='true',503,'video_analysis_disabled','Authorized transcript analysis is unavailable in this environment.');
      demand(job.actor_id===member.userId&&job.transcript_ciphertext&&job.transcript_expires_at?.getTime()>Date.now(),409,'video_transcript_required','Attach the authorized captions again to retry analysis.');
    }
  }
  await client.query("UPDATE study_video_jobs SET state='queued',next_at=now(),lease_until=NULL,code=NULL,updated_at=now() WHERE church_id=$1 AND id=$2",[churchId,job.id]);
  await client.query('UPDATE study_video_sources SET status=$3,message=NULL,updated_at=now() WHERE church_id=$1 AND id=$2',[churchId,sourceId,job.kind==='analysis'?'queued':'validating']);
  return getVideoSource(client,churchId,member,sourceId);
}

export async function removeVideoSource(client:PoolClient,churchId:string,member:Membership,sourceId:string) {
  const row=await scopedRow(client,churchId,member,sourceId,true);
  if(row.study_id){
    const used=await client.query("SELECT 1 FROM revisions WHERE church_id=$1 AND aggregate_id=$2 AND payload->'blocks' @> jsonb_build_array(jsonb_build_object('video',jsonb_build_object('sourceId',$3::text))) LIMIT 1",[churchId,row.study_id,sourceId]);
    demand(!used.rowCount,409,'video_source_in_use','A saved study revision references this source.');
  }
  // Keep the bounded operations ledger so removal cannot reset the church's daily limits.
  await client.query(`UPDATE study_video_jobs SET state=CASE WHEN state IN ('queued','running') THEN 'cancelled' ELSE state END,
    transcript_ciphertext=NULL,transcript_expires_at=NULL,lease_until=NULL,updated_at=now() WHERE church_id=$1 AND source_id=$2`,[churchId,sourceId]);
  await client.query(`UPDATE study_video_sources SET removed_at=now(),status='cancelled',title=NULL,channel=NULL,duration_seconds=NULL,thumbnail_url=NULL,published_at=NULL,youtube_visibility=NULL,
    playback_available=false,metadata_checked_at=NULL,analysis=NULL,analysis_key=NULL,analysis_expires_at=NULL,message=NULL,updated_at=now() WHERE church_id=$1 AND id=$2`,[churchId,sourceId]);
  await audit(client,churchId,member.userId,'video_source.removed',sourceId);
  return {removed:true};
}

export async function eraseActorVideoData(client:PoolClient,churchId:string,actorId:string) {
  const affected=await client.query(`SELECT s.id FROM study_video_sources s
    WHERE s.church_id=$1 AND ((s.study_id IS NULL AND s.actor_id=$2) OR EXISTS (
      SELECT 1 FROM study_video_jobs j WHERE j.church_id=s.church_id AND j.source_id=s.id AND j.actor_id=$2
    )) ORDER BY s.id FOR UPDATE OF s`,[churchId,actorId]);
  const sourceIds=affected.rows.map(row=>row.id);
  if(!sourceIds.length)return;
  const cancelled=await client.query(`UPDATE study_video_jobs SET state='cancelled',code='privacy_erasure',lease_until=NULL,
    transcript_ciphertext=NULL,transcript_expires_at=NULL,updated_at=now()
    WHERE church_id=$1 AND actor_id=$2 AND source_id=ANY($3::uuid[]) AND state IN ('queued','running') RETURNING source_id`,
    [churchId,actorId,sourceIds]);
  await client.query(`UPDATE study_video_jobs SET transcript_ciphertext=NULL,transcript_expires_at=NULL
    WHERE church_id=$1 AND actor_id=$2 AND source_id=ANY($3::uuid[]) AND transcript_ciphertext IS NOT NULL`,[churchId,actorId,sourceIds]);
  await client.query(`UPDATE study_video_sources SET status=CASE WHEN playback_available THEN 'available' ELSE 'unavailable' END,
    message=NULL,updated_at=now() WHERE church_id=$1 AND study_id IS NOT NULL AND id=ANY($2::uuid[])
    AND status IN ('queued','analyzing','validating')`,[churchId,cancelled.rows.map(row=>row.source_id)]);
  await client.query(`UPDATE study_video_sources SET removed_at=now(),status='cancelled',title=NULL,channel=NULL,duration_seconds=NULL,
    thumbnail_url=NULL,published_at=NULL,youtube_visibility=NULL,playback_available=false,metadata_checked_at=NULL,analysis=NULL,analysis_key=NULL,
    analysis_expires_at=NULL,message=NULL,updated_at=now()
    WHERE church_id=$1 AND actor_id=$2 AND study_id IS NULL AND removed_at IS NULL`,[churchId,actorId]);
}
