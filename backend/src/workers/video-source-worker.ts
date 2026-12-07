import {randomUUID} from 'node:crypto';
import type {PoolClient} from 'pg';
import {ApiError} from '../api/errors.js';
import type {Database} from '../infrastructure/database.js';
import {cowriterConfig} from '../integrations/cowriter.js';
import {IntegrationError} from '../integrations/errors.js';
import {GeminiYouTubeAnalysisProvider,youtubeAnalysisConfig,type YouTubeAnalysisProvider} from '../integrations/gemini-youtube-analysis.js';
import {decryptToken} from '../integrations/planning-center.js';
import {lookupYoutubeVideo,type VideoMetadata} from '../integrations/youtube-source.js';
import {AzureTranscriptAnalysisProvider,parseTimestampedTranscript,type VideoAnalysisProvider,type VideoAnalysisResult} from '../integrations/video-transcript-analysis.js';
import {getVideoSource,videoProcessingLimits,videoSourcesEnabled,videoTranscriptBinding,videoTranscriptKey,youtubeAttemptsToday,youtubeJobAnalysisKey,youtubeMetadataKey,type VideoAnalysisMode,type YouTubeAnalysisRuntime} from '../modules/video-sources.js';
import {assertVideoUseAuthorized} from '../modules/video-use-policy.js';

type JobKind='metadata'|'analysis';
interface ClaimedJob {church_id:string;id:string;source_id:string;actor_id:string;kind:JobKind;attempts:number;video_id:string;duration_seconds:number|null;transcript_ciphertext:string|null;analysis_key:string|null;analysis_mode:VideoAnalysisMode|null;rights_confirmed_at:Date|null}
export interface VideoWorkerOptions {lookup?:(id:string)=>Promise<VideoMetadata>;provider?:VideoAnalysisProvider;transcriptKey?:string;youtubeProvider?:YouTubeAnalysisProvider;youtubeRuntime?:YouTubeAnalysisRuntime}

async function tenantWork<T>(database:Database,churchId:string,callback:(client:PoolClient)=>Promise<T>) {
  const client=await database.pool.connect();
  try{
    await client.query('BEGIN');
    await client.query("SELECT set_config('app.church_id',$1,true),set_config('app.user_id','worker',true)",[churchId]);
    const result=await callback(client);
    await client.query('COMMIT');
    return result;
  }catch(error){await client.query('ROLLBACK');throw error;}
  finally{client.release();}
}

async function claim(database:Database,churchId:string,enabled:boolean,directAvailable:boolean):Promise<ClaimedJob|null> {
  return tenantWork(database,churchId,async client=>{
    // Workers serialize claims per tenant. Source rows are locked before job rows throughout.
    const dispatcher=(await client.query('SELECT pg_try_advisory_xact_lock(hashtextextended($1,0)) AS acquired',[`video-worker:${churchId}`])).rows[0];
    if(!dispatcher.acquired)return null;
    const dead=(await client.query(`SELECT s.id AS source_id,j.id,j.state,j.kind,j.lease_until,j.transcript_expires_at
      FROM study_video_sources s JOIN study_video_jobs j ON j.church_id=s.church_id AND j.source_id=s.id
      WHERE s.church_id=$1 AND ((j.state='running' AND j.lease_until<=now()) OR (j.transcript_ciphertext IS NOT NULL AND j.transcript_expires_at<=now()))
      ORDER BY j.created_at LIMIT 16 FOR UPDATE OF s SKIP LOCKED`,[churchId])).rows;
    for(const stale of dead){
      const interrupted=stale.state==='running'&&stale.lease_until?.getTime()<=Date.now();
      const expired=stale.transcript_expires_at?.getTime()<=Date.now();
      const code=expired?'transcript_expired':'submission_unknown';
      if(interrupted||stale.state==='queued'){
        await client.query("UPDATE study_video_jobs SET state='failed',code=$3,lease_until=NULL,updated_at=now() WHERE church_id=$1 AND id=$2",[churchId,stale.id,code]);
        await client.query("UPDATE study_video_sources SET status='failed',message=$3,updated_at=now() WHERE church_id=$1 AND id=$2",[churchId,stale.source_id,expired?'Caption processing expired. Attach the authorized transcript again.':'Processing was interrupted. Check the source and retry if needed.']);
      }
      if(expired)await client.query('UPDATE study_video_jobs SET transcript_ciphertext=NULL,transcript_expires_at=NULL WHERE church_id=$1 AND id=$2',[churchId,stale.id]);
    }
    await client.query(`UPDATE study_video_sources SET analysis=NULL,analysis_expires_at=NULL,analysis_key=NULL,status=CASE WHEN status='ready' THEN 'available' ELSE status END
      WHERE church_id=$1 AND analysis_expires_at<=now()`,[churchId]);
    await client.query(`UPDATE study_video_sources SET title=NULL,channel=NULL,thumbnail_url=NULL,published_at=NULL,duration_seconds=NULL,playback_available=false,youtube_visibility=NULL
      WHERE church_id=$1 AND metadata_checked_at<=now()-interval '14 days' AND (title IS NOT NULL OR duration_seconds IS NOT NULL)`,[churchId]);
    await client.query("DELETE FROM study_video_jobs WHERE church_id=$1 AND created_at<now()-interval '90 days' AND state NOT IN ('queued','running')",[churchId]);
    await client.query("DELETE FROM study_video_sources s WHERE s.church_id=$1 AND s.removed_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM study_video_jobs j WHERE j.church_id=s.church_id AND j.source_id=s.id)",[churchId]);
    if(!enabled)return null;
    if((await client.query("SELECT 1 FROM study_video_jobs WHERE church_id=$1 AND state='running'",[churchId])).rowCount)return null;
    const job=(await client.query(`SELECT j.*,s.video_id,s.duration_seconds FROM study_video_jobs j JOIN study_video_sources s ON s.church_id=j.church_id AND s.id=j.source_id
      WHERE j.church_id=$1 AND j.state='queued' AND j.next_at<=now() AND s.removed_at IS NULL
      ORDER BY j.next_at,j.created_at,j.id LIMIT 1 FOR UPDATE OF s SKIP LOCKED`,[churchId])).rows[0] as ClaimedJob|undefined;
    if(job){
      if(job.analysis_mode==='youtube'&&await youtubeAttemptsToday(client,churchId)>=videoProcessingLimits().youtubeAttemptsPerDay){
        await client.query("UPDATE study_video_jobs SET next_at=now()+interval '1 hour' WHERE church_id=$1 AND id=$2",[churchId,job.id]);
        await client.query("UPDATE study_video_sources SET message='Waiting for the church’s direct YouTube analysis allowance to renew.' WHERE church_id=$1 AND id=$2",[churchId,job.source_id]);
        return null;
      }
      await client.query("UPDATE study_video_jobs SET state='running',attempts=attempts+1,lease_until=now()+interval '12 minutes',updated_at=now() WHERE church_id=$1 AND id=$2",[churchId,job.id]);
      if(job.kind==='analysis')await client.query("UPDATE study_video_sources SET status='analyzing',message=NULL,updated_at=now() WHERE church_id=$1 AND id=$2",[churchId,job.source_id]);
      return {...job,attempts:job.attempts+1};
    }
    // Treat refreshes as metadata work. It should never replace fresh analysis or take priority over explicit requests.
    const refresh=(await client.query(`SELECT s.id,s.actor_id,s.video_id,s.duration_seconds FROM study_video_sources s
      WHERE s.church_id=$1 AND s.removed_at IS NULL AND ((s.study_id IS NOT NULL AND s.metadata_checked_at<=now()-interval '7 days')
        OR ($3::boolean AND s.youtube_visibility IS NULL AND s.playback_available AND s.metadata_checked_at IS NOT NULL))
      AND NOT EXISTS(SELECT 1 FROM study_video_jobs j WHERE j.church_id=s.church_id AND j.source_id=s.id AND (j.state IN ('queued','running') OR j.kind='metadata' AND j.created_at>now()-interval '24 hours'))
      AND (SELECT count(*) FROM study_video_jobs recent WHERE recent.church_id=$1 AND recent.kind='metadata' AND recent.created_at>now()-interval '24 hours')<$2
      ORDER BY s.metadata_checked_at,s.id LIMIT 1 FOR UPDATE OF s SKIP LOCKED`,[churchId,videoProcessingLimits().metadataPerDay,directAvailable])).rows[0];
    if(!refresh)return null;
    const jobId=randomUUID();
    await client.query("INSERT INTO study_video_jobs(church_id,id,source_id,actor_id,kind,state,attempts,lease_until) VALUES($1,$2,$3,$4,'metadata','running',1,now()+interval '12 minutes')",[churchId,jobId,refresh.id,refresh.actor_id]);
    return {church_id:churchId,id:jobId,source_id:refresh.id,actor_id:refresh.actor_id,kind:'metadata',attempts:1,video_id:refresh.video_id,duration_seconds:refresh.duration_seconds,transcript_ciphertext:null,analysis_key:null,analysis_mode:null,rights_confirmed_at:null};
  });
}

async function authorizedJob(database:Database,job:ClaimedJob) {
  return database.transaction(job.church_id,job.actor_id,async(client,member)=>{
    const active=(await client.query("SELECT 1 FROM study_video_jobs WHERE church_id=$1 AND id=$2 AND state='running' AND lease_until>now()",[job.church_id,job.id])).rowCount;
    if(!active)throw new ApiError(409,'video_job_cancelled','Video processing stopped.');
    if(job.kind==='analysis'&&!member.capabilities.includes('ai:use'))throw new ApiError(403,'video_analysis_authority','The contributor can no longer request analysis.');
    if(job.analysis_mode==='youtube')await assertVideoUseAuthorized(client,job.church_id,'direct_analysis');
    return getVideoSource(client,job.church_id,member,job.source_id);
  });
}

async function settle(database:Database,job:ClaimedJob,update:(client:PoolClient)=>Promise<void>) {
  await tenantWork(database,job.church_id,async client=>{
    const locked=(await client.query('SELECT 1 FROM study_video_sources WHERE church_id=$1 AND id=$2 FOR UPDATE',[job.church_id,job.source_id])).rowCount;
    if(!locked)return;
    const active=(await client.query("SELECT 1 FROM study_video_jobs WHERE church_id=$1 AND id=$2 AND state='running' AND attempts=$3 FOR UPDATE",[job.church_id,job.id,job.attempts])).rowCount;
    if(active)await update(client);
  });
}

async function metadataComplete(database:Database,job:ClaimedJob,metadata:VideoMetadata) {
  await settle(database,job,async client=>{
    const retainAnalysis=`$8 AND duration_seconds=$5 AND (analysis->>'provenance' IS DISTINCT FROM 'youtube_gemini' OR $10::text='public')`;
    await client.query(`UPDATE study_video_sources SET title=$3,channel=$4,duration_seconds=$5,thumbnail_url=$6,published_at=$7,playback_available=$8,youtube_visibility=$10,metadata_checked_at=now(),
      status=CASE WHEN NOT $8::boolean THEN 'unavailable' WHEN analysis IS NOT NULL AND analysis_expires_at>now() AND ${retainAnalysis} THEN 'ready' ELSE 'available' END,message=$9,
      analysis=CASE WHEN ${retainAnalysis} THEN analysis END,analysis_key=CASE WHEN ${retainAnalysis} THEN analysis_key END,analysis_expires_at=CASE WHEN ${retainAnalysis} THEN analysis_expires_at END,updated_at=now()
      WHERE church_id=$1 AND id=$2`,[job.church_id,job.source_id,metadata.title,metadata.channel,metadata.durationSeconds,metadata.thumbnailUrl,metadata.publishedAt,metadata.playbackAvailable,metadata.message,metadata.visibility??null]);
    await client.query("UPDATE study_video_jobs SET state='complete',lease_until=NULL,updated_at=now() WHERE church_id=$1 AND id=$2",[job.church_id,job.id]);
  });
}

async function analysisComplete(database:Database,job:ClaimedJob,result:VideoAnalysisResult) {
  await settle(database,job,async client=>{
    if(job.analysis_mode==='youtube')await assertVideoUseAuthorized(client,job.church_id,'direct_analysis');
    const retentionDays=job.analysis_mode==='youtube'?7:21;
    await client.query("UPDATE study_video_sources SET analysis=$3,analysis_key=$4,analysis_expires_at=now()+($5::int*interval '1 day'),status='ready',message=NULL,updated_at=now() WHERE church_id=$1 AND id=$2",[job.church_id,job.source_id,JSON.stringify(result.analysis),job.analysis_key,retentionDays]);
    await client.query("UPDATE study_video_jobs SET state='complete',lease_until=NULL,transcript_ciphertext=NULL,transcript_expires_at=NULL,input_tokens=$3,output_tokens=$4,updated_at=now() WHERE church_id=$1 AND id=$2",[job.church_id,job.id,result.inputTokens,result.outputTokens]);
  });
}

async function jobFailed(database:Database,job:ClaimedJob,error:unknown,requests:number) {
  const providerError=error instanceof IntegrationError?error:null;
  const code=providerError?.code??(error instanceof ApiError?error.code:'video_processing_failed');
  const retry=providerError?.statusCode===429&&job.attempts<3&&(job.kind==='metadata'||requests<=1);
  const message=videoJobFailureMessage(job,error,code,retry);
  const pause=Math.min(600,Math.max(30,providerError?.retryAfterSeconds??60));
  await settle(database,job,async client=>{
    await client.query("UPDATE study_video_jobs SET state=$3,code=$4,lease_until=NULL,next_at=now()+($5::int*interval '1 second'),updated_at=now() WHERE church_id=$1 AND id=$2",[job.church_id,job.id,retry?'queued':'failed',code,pause]);
    await client.query('UPDATE study_video_sources SET status=$3,message=$4,updated_at=now() WHERE church_id=$1 AND id=$2',[job.church_id,job.source_id,retry?(job.kind==='metadata'?'validating':'queued'):'failed',message]);
  });
}

function videoJobFailureMessage(job:ClaimedJob,error:unknown,code:string,retry:boolean) {
  if(retry)return 'The provider is busy. Processing will retry automatically.';
  if(code==='youtube_not_configured')return 'A YouTube Data API key has not been configured for this environment.';
  if(error instanceof ApiError)return error.message;
  if(job.kind==='metadata')return 'YouTube details could not be verified. Retry the source or choose another video.';
  if(code==='SUBMISSION_UNKNOWN')return 'The provider did not confirm its response. Retry after reviewing this interrupted request.';
  if(job.analysis_mode==='youtube'){
    if(['gemini_identity_unavailable','gemini_configuration'].includes(code))return 'Direct video analysis could not connect to the configured provider. Contact your Rooted Together administrator.';
    return 'The video could not be analyzed reliably. Retry or choose another public recording.';
  }
  return 'The authorized captions could not be analyzed reliably. Check the captions and retry.';
}

export async function runVideoSourceWork(database:Database,options:VideoWorkerOptions={}):Promise<{steps:number}> {
  const enabled=videoSourcesEnabled();
  const directAvailable=process.env.STUDY_VIDEO_YOUTUBE_ANALYSIS_ENABLED==='true'&&Boolean(options.lookup??youtubeMetadataKey());
  const churches=(await database.pool.query('SELECT id FROM worker_churches() ORDER BY id')).rows as {id:string}[];
  let steps=0;
  for(const {id:churchId} of churches){
    const job=await claim(database,churchId,enabled,directAvailable);
    if(!job)continue;
    steps++;
    let requests=0;
    try{
      // Refreshes only use a previously validated provider ID. Initial metadata and all analysis recheck the contributor.
      if(!job.duration_seconds&&job.kind==='metadata'){
        try{await authorizedJob(database,job);}catch{throw new ApiError(403,'video_job_authority','The contributor can no longer access this source.');}
      }
      if(job.kind==='metadata'){
        const key=youtubeMetadataKey();
        if(!options.lookup&&!key)throw new IntegrationError('youtube_not_configured','YouTube metadata access is not configured.',503);
        const metadata=options.lookup?await options.lookup(job.video_id):await lookupYoutubeVideo(job.video_id,key!);
        await metadataComplete(database,job,metadata);
      }else if(job.analysis_mode==='youtube'){
        const config=(options.youtubeRuntime??youtubeAnalysisConfig)();
        if(!directAvailable||!config)throw new ApiError(503,'youtube_analysis_disabled','Direct YouTube analysis is unavailable in this environment.');
        const source=await authorizedJob(database,job);
        if(!job.rights_confirmed_at||!source.youtubeAnalysisEligible||!source.durationSeconds||source.durationSeconds!==job.duration_seconds)throw new ApiError(409,'video_source_changed','Video availability or duration changed. Retry to verify the source details.');
        if(job.analysis_key!==youtubeJobAnalysisKey(config,job.video_id,source.durationSeconds))throw new ApiError(409,'youtube_analysis_configuration_changed','Direct analysis configuration changed. Start a new analysis to use the current provider.');
        // A previously public recording can change to unlisted or private between queueing and submission.
        const metadata=options.lookup?await options.lookup(job.video_id):await lookupYoutubeVideo(job.video_id,youtubeMetadataKey()!);
        if(!metadata.playbackAvailable||metadata.visibility!=='public'||metadata.durationSeconds!==source.durationSeconds)throw new ApiError(409,'video_source_changed','Video availability or duration changed. Retry to verify the source details.');
        const provider=options.youtubeProvider??new GeminiYouTubeAnalysisProvider(config);
        const result=await provider.analyze(job.video_id,source.durationSeconds,async()=>{await authorizedJob(database,job);requests++;});
        if(result.analysis.provenance!=='youtube_gemini')throw new IntegrationError('youtube_analysis_provenance','Direct analysis returned unexpected provenance.',502);
        // The provider may already have billed a finished response when a contributor cancels or church approval is revoked.
        await tenantWork(database,churchId,async client=>{
          await client.query('UPDATE study_video_jobs SET input_tokens=$4,output_tokens=$5 WHERE church_id=$1 AND id=$2 AND attempts=$3',[churchId,job.id,job.attempts,result.inputTokens,result.outputTokens]);
        });
        await authorizedJob(database,job);
        await analysisComplete(database,job,result);
      }else{
        const key=options.transcriptKey??videoTranscriptKey();
        if(!key||!job.transcript_ciphertext||!job.duration_seconds||!options.provider&&process.env.STUDY_VIDEO_TRANSCRIPT_ENABLED!=='true')throw new IntegrationError('video_analysis_unavailable','Authorized transcript analysis is unavailable.',503);
        const provider=options.provider??new AzureTranscriptAnalysisProvider(cowriterConfig());
        const cues=parseTimestampedTranscript(decryptToken(job.transcript_ciphertext,videoTranscriptBinding(churchId,job.id),key),job.duration_seconds);
        const result=await provider.analyze(cues,job.duration_seconds,async()=>{
          const source=await authorizedJob(database,job);
          if(!source.playbackAvailable||source.durationSeconds!==job.duration_seconds)throw new ApiError(409,'video_source_changed','Video eligibility changed before processing.');
          requests++;
        });
        await authorizedJob(database,job);
        await analysisComplete(database,job,result);
      }
    }catch(error){await jobFailed(database,job,error,requests);}
  }
  return {steps};
}
