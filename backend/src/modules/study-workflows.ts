import { preserveScriptureDraftFields, scriptureWorkflowSource, type ScriptureGrounding } from './workflow-grounding.js';
import { assignGroupStudy, managesGroup } from './study-group-assignment.js';
import { randomUUID } from 'node:crypto';
import { DateTime } from 'luxon';
import type { PoolClient } from 'pg';
import { Database, requireCapability, type Membership } from '../infrastructure/database.js';
import { demand } from '../api/errors.js';
import { audit, createContent, loadAggregate, requireEditor } from './editorial.js';
import { saveRevision } from './save-revision.js';
import { blankPlan, canonical, hash, insertRevision } from './revisions.js';
import { demoProfile, transcriptText } from '../integrations/cowriter.js';
import { studyWorkflowConfig } from '../integrations/workflow-runtime.js';
import { prepareWorkflowRequest, selectSourceExcerpt, sourceReferences, validateCompleteDay, validateWorkflowPlan, weekSunday, WorkflowModel, type WorkflowModelRequest, type WorkflowModelResult } from '../integrations/study-workflow.js';
import type { WorkflowPlan, WorkflowSummary } from '../../contracts/study-workflow.js';
import type { OpenAIConfig } from '../integrations/ai.js';
import { resolveCivilTime } from '../integrations/time.js';
import { resolveKjv } from '../integrations/kjv.js';
import { currentReviewGraph, extendGraph, initialGraph, markOpenTasks, orchestrationGraph, plannedGraph, readyToRun, requeueFailedTasks, saveGraph, updateTask, type OrchestrationGraph } from './cowriter-orchestration.js';
import { CowriterManagerPlanner, managerLedgerSchema, synthesizeManagerLedger, validateManagerPlan, type ManagerPlannerInput, type ManagerPlannerResult } from './cowriter-manager-plan.js';
import { executeManagerImage, executeManagerMove, executeManagerRead, executeManagerRevision, executeManagerScriptureCheck, executeManagerTheologyReview } from './cowriter-manager-tools.js';
import { slotEtag } from './study-lifecycle.js';
import { anchorStudyPlan, studyVisualPrompt } from './study-series.js';
import { applyVideoSelections, collectVideoSources, primaryVideoReferences, rankedVideoCandidates, sourceEvidenceHash, videoClipAvailability, videoFeatureEnabled, videoPreferences, videoTeachingContext, type EvidenceSource } from './cowriter-video-evidence.js';
import { extractYoutubeUrls, getVideoSource } from './video-sources.js';
import { contentPayloadSchema } from '../../contracts/payloads.js';
import { assertVideoUseAuthorized, videoUseAuthorized, videoUseSetupMessage } from './video-use-policy.js';

export interface WorkflowRow {
  sequential:boolean;intent_confirmed:boolean;conversation_source:boolean;source_reviewed:boolean;
  church_id:string;id:string;actor_id:string;series_id:string|null;selected_content_id:string|null;create_series:boolean;assignee_id:string;time_zone:string;local_time:string;
  state:WorkflowSummary['state'];version:number;source_id:string;source_hash:string;profile:string;profile_hash:string;
  reference_sunday:string|Date;plan:WorkflowPlan|null;messages:{role:'user'|'assistant';text:string}[];
  confirmation:{planHash:string;sourceHash:string;profileHash:string;version:number;actorId:string;at:string;selectedBaseRevisionId?:string;grounding?:ScriptureGrounding;groupId?:string}|null;
  mapping:WorkflowSummary['mapping'];tokens_used:number;tokens_reserved:number;attempts:number;error:string|null;expires_at:Date;
  orchestration:OrchestrationGraph;
  manager_plan:ManagerPlannerResult['plan']|null;
  manager_ledger:unknown;
  video_source_ids:string[];
  video_evidence:Record<string,string>;
}
interface SourceRow {id:string;text:string;sha256:string;allowed_references:string[];library_source_id:string|null;library_hash:string|null}
interface ManagerJobRequest {input:ManagerPlannerInput;reservation:number}
interface JobRow {church_id:string;id:string;run_id:string;actor_id:string;kind:'manager'|'plan'|'day';local_date:string|null;run_version:number;prepared:WorkflowModelRequest|ManagerJobRequest;reservation:number;period:string;state:string;result:WorkflowModelResult|ManagerPlannerResult|null}
export type WorkflowRuntime=()=>OpenAIConfig;
const monthNames=['january','february','march','april','may','june','july','august','september','october','november','december'];
function explicitStudyDate(request:string,defaultYear:number):string|null {
  const iso=request.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if(iso){const value=DateTime.fromISO(iso[0],{zone:'UTC'});return value.isValid&&value.toISODate()===iso[0]?iso[0]:null;}
  const named=request.match(new RegExp(`\\b(${monthNames.join('|')})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(20\\d{2}))?\\b`,'i'));
  if(!named)return null;
  const value=DateTime.fromObject({year:Number(named[3]??defaultYear),month:monthNames.indexOf(named[1]!.toLowerCase())+1,day:Number(named[2])},{zone:'UTC'});
  return value.isValid&&value.toFormat('M')===String(monthNames.indexOf(named[1]!.toLowerCase())+1)&&value.toFormat('d')===String(Number(named[2]))?value.toISODate():null;
}
function sundayOf(date:string,zone:string):string {const day=DateTime.fromISO(date,{zone}).startOf('day');return day.minus({days:day.weekday%7}).toISODate()!;}
function activityPayload(payload:Record<string,unknown>,request:string){
  const references=Array.isArray(payload.references)?payload.references.filter((item):item is string=>typeof item==='string'):[];
  const reference=references.find(item=>!!resolveKjv(item));
  demand(reference,422,'activity_reference_required','The selected study needs a verified KJV reference before adding an activity');
  const title=String(payload.title??'This study').trim().slice(0,180)||'This study';
  const application=String(payload.application??'Take the next faithful step').trim().slice(0,180)||'Take the next faithful step';
  if(/\bmatching\b/i.test(request))return {...payload,matching:{type:'matching',prompt:'Match each study element with its verified value.',pairs:[{left:'Scripture passage',right:reference},{left:'Study title',right:title},{left:'Application step',right:application}],explanation:`These answers come from the current saved study and its verified ${reference} reference.`,reference}};
  return {...payload,quiz:{type:'multiple_choice',prompt:'Which Scripture reference is listed as the grounding passage for this study?',choices:[reference,'No Scripture reference is listed','The passage is not identified'],correctIndex:0,explanation:`The current saved study explicitly lists ${reference} as a grounding passage.`,reference}};
}
function pendingPlan(run:WorkflowRow,plan:WorkflowPlan):WorkflowPlan {
  return run.sequential?{...plan,days:plan.days.slice(run.mapping.length)}:plan;
}
function assertGuidedPlan(run:WorkflowRow,plan:WorkflowPlan) {
  if(!run.sequential||!run.intent_confirmed||!run.plan)return;
  demand(plan.days.length===run.plan.days.length&&plan.weekStart===run.plan.weekStart,409,'intent_changed','The confirmed day count or week changed. Start a new conversation to change the request.');
  for(let index=0;index<run.plan.days.length;index++)if(index!==run.mapping.length){
    demand(canonical(plan.days[index])===canonical(run.plan.days[index]),409,'day_scope_changed','Only the current day can be adjusted. Other days retain their own review step.');
  }
}
export async function confirmIntent(client:PoolClient,member:Membership,run:WorkflowRow,planHash:string,reviewedSource=false) {
  workflowPermission(member);
  demand(run.sequential&&!run.intent_confirmed&&run.state==='direction_review'&&run.plan,409,'intent_unavailable','Wait for the request understanding before confirming it');
  demand(planHash===hash(canonical(run.plan)),409,'intent_stale','Review the latest request understanding');
  demand(!run.conversation_source||run.source_reviewed||reviewedSource,422,'source_review_required','Review the conversation notes and confirm permission to use them before agreeing to the plan');
  await boundSource(client,run);
  await confirmedWorkflowVideos(client,member,run);
  const day=run.plan.days[0]!;
  await client.query("UPDATE study_workflows SET intent_confirmed=true,source_reviewed=true,version=version+1,messages=messages||$3::jsonb,updated_at=now() WHERE church_id=$1 AND id=$2",[run.church_id,run.id,JSON.stringify([{role:'user',text:'I confirm this understanding of my request.'},{role:'assistant',text:`Let us develop day 1 (${day.date}): ${day.title}. ${day.objective} References: ${day.references.join(', ')}. Please review the teaching details or tell me what to adjust. I will only create this day after your explicit confirmation.`}])]);
}
export function workflowPermission(member:Membership) {
  for(const cap of ['workspace:read','ai:use','series:manage','plans:edit','content:edit'])requireCapability(member,cap);
}
export async function workflowRun(client:PoolClient,churchId:string,id:string):Promise<WorkflowRow> {
  const row=(await client.query('SELECT *,reference_sunday::text AS reference_sunday FROM study_workflows WHERE church_id=$1 AND id=$2 AND expires_at>now() AND state<>\'erased\' FOR UPDATE',[churchId,id])).rows[0];
  demand(row,404,'workflow_not_found','Workflow unavailable, expired, or private to another contributor');return row;
}
export async function workflowView(client:PoolClient,run:WorkflowRow):Promise<WorkflowSummary> {
  const source=(await client.query('SELECT text FROM study_workflow_sources WHERE church_id=$1 AND id=$2',[run.church_id,run.source_id])).rows[0];
  const jobs=(await client.query('SELECT id,kind,local_date::text AS date,state,error,usage FROM study_workflow_jobs WHERE church_id=$1 AND run_id=$2 ORDER BY created_at,id',[run.church_id,run.id])).rows;
  const reviews=(await client.query('SELECT id,local_date::text AS date,content_id AS "contentId",revision_id AS "revisionId",checks,warning_count AS "warningCount",human_review_required AS "humanReviewRequired" FROM study_workflow_reviews WHERE church_id=$1 AND run_id=$2 ORDER BY local_date,id',[run.church_id,run.id])).rows as WorkflowSummary['reviews'];
  const publicationReadiness:WorkflowSummary['publicationReadiness']=[];
  if(run.mapping.length){
    const ids=run.mapping.map(item=>item.contentId);
    const rows=(await client.query(`SELECT a.id,a.status,a.version,a.head_revision_id,a.approval_id,r.payload,
      (SELECT q.id FROM study_review_requests q WHERE q.church_id=a.church_id AND q.content_id=a.id AND q.revision_id=a.head_revision_id AND q.status='pending' ORDER BY q.created_at DESC LIMIT 1) AS review_request_id
      FROM aggregates a JOIN revisions r ON r.church_id=a.church_id AND r.id=a.head_revision_id
      WHERE a.church_id=$1 AND a.id=ANY($2::uuid[])`,[run.church_id,ids])).rows;
    const byId=new Map(rows.map(row=>[row.id,row]));
    for(const mapped of run.mapping){
      const row=byId.get(mapped.contentId);
      if(!row){publicationReadiness.push({contentId:mapped.contentId,revisionId:mapped.revisionId,etag:null,status:'missing',missingFields:['study'],reviewRequestId:null,approvalId:null,checksCurrent:false});continue;}
      const payload=row.payload as Record<string,unknown>;
      const missingFields=['title','body','reflection','discussionQuestion','application'].filter(field=>typeof payload[field]!=='string'||!String(payload[field]).trim());
      if(!Array.isArray(payload.references)||!payload.references.length)missingFields.push('references');
      publicationReadiness.push({contentId:row.id,revisionId:row.head_revision_id,etag:`"${row.id}:${row.version}"`,status:row.status,missingFields,reviewRequestId:row.review_request_id??null,approvalId:row.approval_id??null,checksCurrent:reviews.some(review=>review.revisionId===row.head_revision_id)});
    }
  }
  let selectedSourceExcerpt:string|null=null;
  // Human decisions happen in the study editor. Show the current revision's
  // approval rather than the creation-time snapshot in this private workflow.
  run.orchestration=currentReviewGraph(run.orchestration,run.mapping,publicationReadiness);
  if(source?.text){try{selectedSourceExcerpt=selectSourceExcerpt(source.text,run.plan?.days[run.mapping.length]?.objective??run.messages.find(message=>message.role==='user')?.text??'');}catch{selectedSourceExcerpt=null;}}
  return {videoSourceIds:run.video_source_ids??[],conversationSource:run.conversation_source,sourceReviewed:run.source_reviewed,sequential:run.sequential,intentConfirmed:run.intent_confirmed,id:run.id,state:run.state,version:run.version,sourceHash:run.source_hash,profileHash:run.profile_hash,planHash:run.plan?hash(canonical(run.plan)):null,seriesId:run.series_id,selectedStudyId:run.selected_content_id,createNewSeries:run.create_series,assigneeId:run.assignee_id,localTime:run.local_time,timeZone:run.time_zone,plan:run.plan,sourceId:run.source_id,sourceText:source?.text??'',selectedSourceExcerpt,messages:run.messages,jobs,mapping:run.mapping,tokensUsed:run.tokens_used,tokensReserved:run.tokens_reserved,attempts:run.attempts,error:run.error,expiresAt:run.expires_at.toISOString(),managerPlan:run.manager_plan,managerLedger:managerLedgerSchema.parse(run.manager_ledger),orchestration:orchestrationGraph.parse(run.orchestration??[]),reviews,publicationReadiness};
}
export async function profileSnapshot(client:PoolClient,churchId:string) {
  const budget=(await client.query('SELECT * FROM provider_budgets WHERE church_id=$1',[churchId])).rows[0];
  const profile=budget?.rights_confirmed?budget.profile:demoProfile;
  return {profile,hash:hash(canonical({profile,version:budget?.rights_confirmed?budget.profile_version:'demo-collaborator-v1'}))};
}
async function boundSource(client:PoolClient,run:WorkflowRow):Promise<SourceRow> {
  const source=(await client.query('SELECT * FROM study_workflow_sources WHERE church_id=$1 AND id=$2 AND run_id=$3',[run.church_id,run.source_id,run.id])).rows[0] as SourceRow;
  demand(source&&hash(source.text)===run.source_hash&&source.sha256===run.source_hash,409,'source_changed','Reviewed workflow source is unavailable or changed');
  if(source.library_source_id){
    const original=(await client.query('SELECT s.payload,s.rights FROM sources s JOIN provider_source_reviews r ON r.church_id=s.church_id AND r.source_id=s.id WHERE s.church_id=$1 AND s.id=$2',[run.church_id,source.library_source_id])).rows[0];
    demand(original?.rights.confirmed&&hash(canonical(original.payload))===source.library_hash,409,'source_changed','The library source changed or lost review/rights. Start a fresh workflow.');
  }
  const current=await profileSnapshot(client,run.church_id);demand(current.hash===run.profile_hash,409,'profile_changed','Church teaching profile changed. Revise the plan to review the new direction.');
  demand((await client.query("SELECT 1 FROM memberships WHERE church_id=$1 AND user_id=$2 AND active AND 'plans:edit'=ANY(capabilities) AND 'content:edit'=ANY(capabilities)",[run.church_id,run.assignee_id])).rowCount,409,'assignment_changed','The confirmed contributor is no longer eligible');
  return source;
}

async function refreshWorkflowVideos(client:PoolClient,member:Membership,run:WorkflowRow,task:string,videoSourceIds?:string[]) {
  const ids=videoSourceIds??run.video_source_ids??[];
  demand(videoFeatureEnabled()||!ids.length,503,'video_disabled','Video source analysis is currently unavailable.');
  if(!ids.length&&!run.video_source_ids?.length&&(!videoFeatureEnabled()||!extractYoutubeUrls(task).length))return {sources:[],pause:null};
  const selection=await collectVideoSources(client,member,run.church_id,{task,ids,studyId:run.selected_content_id??undefined});
  const sources=await Promise.all(selection.ids.map(id=>getVideoSource(client,run.church_id,member,id)));
  demand(sources.every(source=>!source.studyId||source.studyId===run.selected_content_id),422,'video_source_scope','Use workspace videos or sources attached to the selected study.');
  const hasDirectEvidence=sources.some(source=>source.analysisMode==='youtube');
  const directAllowed=!hasDirectEvidence||await videoUseAuthorized(client,run.church_id,'direct_analysis',true);
  const ready=sources.filter(source=>source.status==='ready'&&source.analysis&&(directAllowed||source.analysis.provenance!=='youtube_gemini'));
  const readyEvidence=Object.fromEntries(ready.map(source=>[source.id,sourceEvidenceHash(source)]));
  const primaryPending=sources.filter(source=>source.role==='primary'&&!ready.some(accepted=>accepted.id===source.id));
  for(const source of primaryPending)readyEvidence[source.id]='primary_pending';
  await client.query('UPDATE study_workflows SET video_source_ids=$3,video_evidence=$4 WHERE church_id=$1 AND id=$2',[run.church_id,run.id,selection.ids,JSON.stringify(readyEvidence)]);
  run.video_source_ids=selection.ids;run.video_evidence=readyEvidence;
  const primaryPause=primaryPending.some(source=>source.analysisMode==='youtube')&&!directAllowed
    ? videoUseSetupMessage('direct_analysis')
    : primaryPending.length?'The primary video needs a completed analysis before I can build the plan. Check Sources for its status, then ask me to continue.':null;
  return {sources:ready,pause:selection.clarification??primaryPause??videoClipAvailability(task,sources)};
}

async function confirmedWorkflowVideos(client:PoolClient,member:Membership,run:WorkflowRow):Promise<EvidenceSource[]> {
  const bindings=Object.entries(run.video_evidence??{});
  if(!bindings.length)return [];
  demand(videoFeatureEnabled(),503,'video_disabled','Video source analysis is currently unavailable.');
  demand(bindings.every(([,evidence])=>evidence!=='primary_pending'),409,'video_analysis_pending','Review a fresh plan after primary video analysis completes.');
  const sources=await Promise.all(bindings.map(([id])=>getVideoSource(client,run.church_id,member,id)));
  if(sources.some(source=>source.analysisMode==='youtube'))await assertVideoUseAuthorized(client,run.church_id,'direct_analysis');
  for(const source of sources){
    demand(source.status==='ready'&&sourceEvidenceHash(source)===run.video_evidence[source.id],409,'video_evidence_changed','A video source changed. Review a fresh study plan before continuing.');
  }
  return sources;
}

function workflowReferences(source:SourceRow,sources:EvidenceSource[]) {
  return [...new Set([...source.allowed_references,...primaryVideoReferences(sources)])];
}

function workflowVideoSourceText(source:SourceRow,sources:EvidenceSource[]) {
  if(source.text) return source.text;
  return videoTeachingContext(sources.filter(video=>video.role==='primary')).map(video=>[video.summary,...video.themes].join('\n')).join('\n\n');
}

async function usedVideoCandidates(client:PoolClient,run:WorkflowRow) {
  if(!run.video_source_ids?.length||!run.mapping.length)return new Set<string>();
  const revisions=(await client.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=ANY($2::uuid[])',[run.church_id,run.mapping.map(item=>item.revisionId)])).rows;
  return new Set<string>(revisions.flatMap(row=>contentPayloadSchema.parse(row.payload).blocks??[]).flatMap(block=>block.video?.candidateId?[block.video.candidateId]:[]));
}

function workflowVideoOptions(run:WorkflowRow,day:WorkflowPlan['days'][number],sources:EvidenceSource[],used:Set<string>) {
  if(!sources.length)return undefined;
  const {maxClips,maxSeconds}=videoPreferences(run.messages.filter(message=>message.role==='user').map(message=>message.text));
  if(!maxClips)return undefined;
  const candidates=rankedVideoCandidates(sources,[day.title,day.objective,day.theme,...day.references].join(' '),used,maxSeconds).map(({candidate,source})=>({
    id:candidate.id,role:source.role,title:candidate.title.slice(0,160),summary:candidate.summary.slice(0,320),
    duration:candidate.endSeconds-candidate.startSeconds,spokenScriptureReferences:candidate.spokenScriptureReferences.slice(0,5),
    inferredScriptureReferences:candidate.inferredScriptureReferences.slice(0,5),
    contextFlags:candidate.contextFlags.slice(0,4).map(flag=>flag.slice(0,100)),
  }));
  return candidates.length?{limit:maxClips,candidates}:undefined;
}
export function validateWorkflowDates(run:WorkflowRow,plan:WorkflowPlan) {
  for(const day of plan.days) {
    resolveCivilTime({localDate:day.date,localTime:run.local_time,zone:run.time_zone});
  }
}
export async function newWorkflow(client:PoolClient,member:Membership,churchId:string,input:{seriesId?:string;createNewSeries?:boolean;assigneeId:string;localTime:string;task:string;sourceText?:string;librarySourceId?:string;clarificationOnly?:boolean;batch?:boolean;selectedStudyId?:string;videoSourceIds?:string[];scriptureGrounding?:ScriptureGrounding},now:Date,reviewedPlan?:WorkflowPlan) {
  workflowPermission(member);demand(input.assigneeId===member.userId,403,'workflow_assignee','This first release creates drafts assigned to you.');
  const church=(await client.query('SELECT time_zone FROM churches WHERE id=$1',[churchId])).rows[0];
  let selected:{contentId:string;seriesId:string;localDate:string;localTime:string;timeZone:string}|null=null;
  if(input.selectedStudyId){
    const aggregate=await loadAggregate(client,churchId,input.selectedStudyId,'content',true);await requireEditor(client,aggregate,member);
    demand(['draft','changes_requested'].includes(aggregate.status)&&!aggregate.live_publication_id,409,'study_not_editable','Choose an unpublished editable study for managed writing');
    const slot=(await client.query('SELECT series_id,local_date::text AS local_date,local_time,time_zone FROM slots WHERE church_id=$1 AND id=$2',[churchId,aggregate.slot_id])).rows[0];
    demand(slot,404,'study_not_found','The selected study schedule is unavailable');
    selected={contentId:aggregate.id,seriesId:slot.series_id,localDate:slot.local_date,localTime:slot.local_time,timeZone:slot.time_zone};
  }
  const requestedDate=explicitStudyDate(input.task,selected?Number(selected.localDate.slice(0,4)):DateTime.fromJSDate(now,{zone:church.time_zone}).year);
  const selectedDateMismatch=!!selected&&!!requestedDate&&requestedDate!==selected.localDate;
  if(selectedDateMismatch)selected=null;
  if(!input.clarificationOnly&&!selected){demand(selectedDateMismatch||Boolean(input.seriesId)!==Boolean(input.createNewSeries),422,'series_choice','Choose an existing series or create a new series from this conversation');if(input.seriesId&&!selectedDateMismatch)demand((await client.query('SELECT 1 FROM series WHERE church_id=$1 AND id=$2',[churchId,input.seriesId])).rowCount,404,'series_not_found','Choose an existing study series');}
  let sourceText=input.sourceText??'';let libraryHash:string|null=null;
  if(input.librarySourceId){
    const source=(await client.query('SELECT s.payload,s.rights FROM sources s JOIN provider_source_reviews r ON r.church_id=s.church_id AND r.source_id=s.id WHERE s.church_id=$1 AND s.id=$2',[churchId,input.librarySourceId])).rows[0];
    demand(source?.rights.confirmed&&Array.isArray(source.payload.spans),422,'reviewed_source_required','Choose a church-owned reviewed source with confirmed rights');
    sourceText=source.payload.spans.map((span:{text:string})=>span.text).join('\n');libraryHash=hash(canonical(source.payload));
  }
  const directCreation=!!input.clarificationOnly&&requestsStudyCreation(input.task)&&sourceReferences(input.task).length>0;
  sourceText=selected||selectedDateMismatch||directCreation?transcriptText(input.task):input.clarificationOnly||!sourceText?'':transcriptText(sourceText);const scripture = input.scriptureGrounding && reviewedPlan ? scriptureWorkflowSource(reviewedPlan.days.flatMap(day=>day.references)) : undefined;
  demand(!input.scriptureGrounding || (scripture && scripture.text===sourceText),422,'source_changed','Verified Scripture changed. Ask for a new preview.');
  const refs=scripture?.passages.map(passage=>passage.reference)??sourceReferences(sourceText);
  demand((input.clarificationOnly&&!selected)||refs.length||input.videoSourceIds?.length||videoFeatureEnabled()&&/youtu(?:be\.com|\.be)\//i.test(input.task),422,'source_passage_required','Add the sermon passage reference to the reviewed outline before planning; references will not be invented.');
  await client.query("INSERT INTO provider_budgets(church_id,monthly_limit,period,profile,profile_version) VALUES($1,200000,to_char(now() AT TIME ZONE 'UTC','YYYY-MM'),$2,'demo-collaborator-v1') ON CONFLICT DO NOTHING",[churchId,demoProfile]);
  const profile=await profileSnapshot(client,churchId);const id=randomUUID(),sourceId=randomUUID();
  const zone=selected?.timeZone??church.time_zone;const createSeries=selectedDateMismatch||(!selected&&(!!input.createNewSeries||!!input.clarificationOnly));
  await client.query('INSERT INTO study_workflows(church_id,id,actor_id,series_id,selected_content_id,assignee_id,time_zone,local_time,source_id,source_hash,profile,profile_hash,reference_sunday,sequential,create_series,conversation_source,source_reviewed) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)',[churchId,id,member.userId,selectedDateMismatch?null:selected?.seriesId??input.seriesId??null,selected?.contentId??null,input.assigneeId,zone,selected?.localTime??input.localTime,sourceId,hash(sourceText),profile.profile,profile.hash,requestedDate?sundayOf(requestedDate,zone):weekSunday(now,zone),!input.batch,selected?false:createSeries,!!selected||selectedDateMismatch,!selected&&!selectedDateMismatch&&!scripture]);
  await client.query('INSERT INTO study_workflow_sources(church_id,id,run_id,actor_id,text,sha256,allowed_references,library_source_id,library_hash) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[churchId,sourceId,id,member.userId,sourceText,hash(sourceText),JSON.stringify(refs),input.librarySourceId??null,libraryHash]);
  await saveGraph(client,churchId,id,initialGraph(input.task,!input.clarificationOnly));
  const run=await workflowRun(client,churchId,id);
  if(directCreation){await client.query('UPDATE study_workflows SET conversation_source=true,source_reviewed=false WHERE church_id=$1 AND id=$2',[churchId,id]);run.conversation_source=true;run.source_reviewed=false;}
  if (reviewedPlan) {
    demand(input.batch && !run.sequential && !run.conversation_source,422,'workflow_scope','Use an authorized batch and verified grounding.');
    const validated = validateWorkflowPlan(reviewedPlan,refs,run.time_zone);
    run.orchestration=updateTask(run.orchestration,'source','completed',run.source_hash);
    run.orchestration=updateTask(run.orchestration,'plan','completed',hash(canonical(validated)));
    await client.query("UPDATE study_workflows SET state='direction_review' WHERE church_id=$1 AND id=$2",[churchId,id]);
    run.state='direction_review';
    await reviewPlan(client,member,run,validated);
  } else await queuePlan(client,member,run,input.task,false,input.videoSourceIds);
  await audit(client,churchId,member.userId,'workflow.created',id,{sourceHash:run.source_hash});return id;
}
async function reserveJobs(client:PoolClient,run:WorkflowRow,prepared:{date:string|null;kind:'manager'|'plan'|'day';request:WorkflowModelRequest|ManagerJobRequest}[]) {
  const amount=prepared.reduce((sum,item)=>sum+item.request.reservation,0);
  const pending=Number((await client.query("SELECT count(*) FROM study_workflow_jobs WHERE church_id=$1 AND run_id=$2 AND state IN ('pending','running')",[run.church_id,run.id])).rows[0].count);
  demand(run.attempts+pending+prepared.length<=32&&run.tokens_used+run.tokens_reserved+amount<=500000,422,'workflow_budget','This workflow exceeds its 32-attempt or 500,000-token ceiling. Reduce the source or number of days.');
  const budget=(await client.query('SELECT *,to_char(now() AT TIME ZONE \'UTC\',\'YYYY-MM\') AS current_period FROM provider_budgets WHERE church_id=$1 FOR UPDATE',[run.church_id])).rows[0];
  demand(budget,422,'budget_required','Church usage allowance is unavailable');
  demand(budget.period===budget.current_period||budget.reserved_tokens===0,409,'budget_rollover','Prior reservations must be reconciled first');
  const charged=budget.period===budget.current_period?budget.charged_tokens:0;
  demand(charged+budget.reserved_tokens+amount<=budget.monthly_limit,422,'budget_exceeded','The church monthly token allowance cannot cover this workflow. Reduce its scope.');
  await client.query('UPDATE provider_budgets SET period=$2,charged_tokens=$3,reserved_tokens=reserved_tokens+$4 WHERE church_id=$1',[run.church_id,budget.current_period,charged,amount]);
  await client.query('UPDATE study_workflows SET tokens_reserved=tokens_reserved+$3 WHERE church_id=$1 AND id=$2',[run.church_id,run.id,amount]);
  for(const item of prepared)await client.query("INSERT INTO study_workflow_jobs(church_id,id,run_id,actor_id,kind,local_date,run_version,state,prepared,reservation,period) VALUES($1,$2,$3,$4,$5,$6,$7,'pending',$8,$9,$10)",[run.church_id,randomUUID(),run.id,run.actor_id,item.kind,item.date,run.version,JSON.stringify(item.request),item.request.reservation,budget.current_period]);
}
export async function configureWorkflow(client:PoolClient,member:Membership,run:WorkflowRow,input:{seriesId?:string;createNewSeries?:boolean;localTime:string;task?:string;sourceText?:string;librarySourceId?:string;videoSourceIds?:string[]}) {
  workflowPermission(member);
  demand(!run.plan&&!run.intent_confirmed&&!run.mapping.length&&['direction_review','failed','canceled','paused_conflict'].includes(run.state),409,'setup_unavailable','Wait for the current reply before adding planning details');
  demand(!(await client.query("SELECT 1 FROM study_workflow_jobs WHERE church_id=$1 AND run_id=$2 AND state IN ('pending','running')",[run.church_id,run.id])).rowCount,409,'workflow_busy','Wait for the current reply');
  demand(Boolean(input.seriesId)!==Boolean(input.createNewSeries),422,'series_choice','Choose an existing series or create a new series');
  if(input.seriesId)demand((await client.query('SELECT 1 FROM series WHERE church_id=$1 AND id=$2',[run.church_id,input.seriesId])).rowCount,404,'series_not_found','Choose an existing study series');
  let text=input.sourceText??'',libraryHash:string|null=null;
  if(input.librarySourceId){
    const source=(await client.query('SELECT s.payload,s.rights FROM sources s JOIN provider_source_reviews r ON r.church_id=s.church_id AND r.source_id=s.id WHERE s.church_id=$1 AND s.id=$2',[run.church_id,input.librarySourceId])).rows[0];
    demand(source?.rights.confirmed&&Array.isArray(source.payload.spans),422,'reviewed_source_required','Choose a reviewed source with confirmed rights');
    text=source.payload.spans.map((span:{text:string})=>span.text).join('\n');libraryHash=hash(canonical(source.payload));
  }
  text=text?transcriptText(text):'';const refs=sourceReferences(text);demand(refs.length||input.videoSourceIds?.length||run.video_source_ids?.length,422,'source_passage_required','Include the passage reference in the reviewed source');
  const id=randomUUID();
  await client.query('INSERT INTO study_workflow_sources(church_id,id,run_id,actor_id,text,sha256,allowed_references,library_source_id,library_hash) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[run.church_id,id,run.id,member.userId,text,hash(text),JSON.stringify(refs),input.librarySourceId??null,libraryHash]);
  await client.query('UPDATE study_workflows SET series_id=$3,local_time=$4,source_id=$5,source_hash=$6,create_series=$7,version=version+1,confirmation=NULL WHERE church_id=$1 AND id=$2',[run.church_id,run.id,input.seriesId??null,input.localTime,id,hash(text),!!input.createNewSeries]);
  const current=await workflowRun(client,run.church_id,run.id);
  await queuePlan(client,member,current,input.task?.trim()||'Develop the study plan requested in this conversation using the newly reviewed source. Preserve the requested day count, dates and agreed teaching direction.',false,input.videoSourceIds);
}
async function releasePending(client:PoolClient,run:WorkflowRow) {
  const jobs=await client.query("UPDATE study_workflow_jobs SET state='canceled',prepared='{}',finished_at=now() WHERE church_id=$1 AND run_id=$2 AND state='pending' RETURNING reservation,period",[run.church_id,run.id]);
  for(const job of jobs.rows){await client.query('UPDATE provider_budgets SET reserved_tokens=reserved_tokens-$3 WHERE church_id=$1 AND period=$2 AND reserved_tokens>=$3',[run.church_id,job.period,job.reservation]);await client.query('UPDATE study_workflows SET tokens_reserved=tokens_reserved-$3 WHERE church_id=$1 AND id=$2',[run.church_id,run.id,job.reservation]);}
}
export function requestsStudyCreation(task:string) {
  return /\b(?:create|build|generate|prepare)\s+(?:(?:a|an|these|those|the|agreed|discussed|our|my|all|three|3)\s+)*(?:study|studies|devotional|devotionals|draft|drafts|plan|now|them)\b/i.test(task);
}
async function bindConversationNotes(client:PoolClient,run:WorkflowRow,task:string) {
  const notes=[...run.messages.filter(message=>message.role==='user').map(message=>message.text),task].join('\n\n');
  const references=sourceReferences(notes);
  demand(references.length,422,'conversation_passage_required','Which Scripture passage should anchor the study? Add its reference to this conversation before preparing the plan.');
  const text=transcriptText(notes),id=randomUUID();
  await client.query('INSERT INTO study_workflow_sources(church_id,id,run_id,actor_id,text,sha256,allowed_references) VALUES($1,$2,$3,$4,$5,$6,$7)',[run.church_id,id,run.id,run.actor_id,text,hash(text),JSON.stringify(references)]);
  await client.query('UPDATE study_workflows SET source_id=$3,source_hash=$4,conversation_source=true,source_reviewed=false WHERE church_id=$1 AND id=$2',[run.church_id,run.id,id,hash(text)]);
  run.source_id=id;run.source_hash=hash(text);run.conversation_source=true;run.source_reviewed=false;
}
export async function prepareConversationPlan(client:PoolClient,member:Membership,run:WorkflowRow,videoSourceIds?:string[]) {
  workflowPermission(member);
  demand(!run.plan&&!['plan_queued','planning','queued','generating','drafts_saved'].includes(run.state),409,'workflow_busy','Wait for the reply before preparing the plan');
  await queuePlan(client,member,run,'Prepare the agreed study plan from this conversation. Preserve the latest user corrections to dates, audience, length and topics.',true,videoSourceIds);
}
export async function queuePlan(client:PoolClient,member:Membership,run:WorkflowRow,task:string,prepareConversation=false,videoSourceIds?:string[]) {
  workflowPermission(member);demand(!['plan_queued','planning','queued','generating'].includes(run.state)||run.messages.length===0,409,'workflow_busy','Wait or cancel before changing direction');
  const conversationOnly=!!run.plan&&run.mapping.length===run.plan.days.length;
  demand(!(await client.query("SELECT 1 FROM study_workflow_jobs WHERE church_id=$1 AND run_id=$2 AND state='running'",[run.church_id,run.id])).rowCount,409,'workflow_busy','Wait for the submitted call to finish before revising');
  // Reviewing a new profile is explicit through this fresh plan proposal.
  const profile=await profileSnapshot(client,run.church_id);
  await client.query('UPDATE study_workflows SET profile=$3,profile_hash=$4 WHERE church_id=$1 AND id=$2',[run.church_id,run.id,profile.profile,profile.hash]);run.profile=profile.profile;run.profile_hash=profile.hash;
  const priorVideoRequest=run.messages.findLast(message=>message.role==='user'&&/youtu(?:be\.com|\.be)\//i.test(message.text))?.text;
  const registrationTask=priorVideoRequest&&!/youtu(?:be\.com|\.be)\//i.test(task)?task+'\n'+priorVideoRequest:task;
  const videos=await refreshWorkflowVideos(client,member,run,registrationTask,videoSourceIds);
  if(videos.pause){
    await releasePending(client,run);
    await saveGraph(client,run.church_id,run.id,markOpenTasks(run.orchestration??[],'canceled','video_input_needed'));
    await client.query("UPDATE study_workflows SET state='direction_review',version=version+1,confirmation=NULL,error=NULL,messages=messages||$3::jsonb,updated_at=now() WHERE church_id=$1 AND id=$2",[run.church_id,run.id,JSON.stringify([{role:'user',text:task},{role:'assistant',text:videos.pause}])]);
    return;
  }
  const hasPrimary=videos.sources.some(source=>source.role==='primary');
  if(!hasPrimary&&!run.plan&&!run.conversation_source&&!run.series_id&&(prepareConversation||(run.messages.length>0&&requestsStudyCreation(task)&&sourceReferences(run.messages.filter(message=>message.role==='user').map(message=>message.text).join('\n')+'\n'+task).length>0)))await bindConversationNotes(client,run,task);
  let source=await boundSource(client,run);
  const allowedReferences=workflowReferences(source,videos.sources);
  if(hasPrimary&&!allowedReferences.length){
    const userReferences=sourceReferences([...run.messages.filter(message=>message.role==='user').map(message=>message.text),task].join('\n')).filter(reference=>!!resolveKjv(reference));
    if(userReferences.length){await bindConversationNotes(client,run,task);source=await boundSource(client,run);}
  }
  const references=workflowReferences(source,videos.sources);
  if(hasPrimary&&!references.length){
    await releasePending(client,run);
    await client.query("UPDATE study_workflows SET state='direction_review',version=version+1,confirmation=NULL,error=NULL,messages=messages||$3::jsonb,updated_at=now() WHERE church_id=$1 AND id=$2",[run.church_id,run.id,JSON.stringify([{role:'user',text:task},{role:'assistant',text:'Which Scripture passage should anchor the study? Add its reference so I can build a plan using the analyzed teaching.'}])]);
    return;
  }
  const activeSource=source;
  let graph=run.orchestration?.length?extendGraph(run.orchestration,task):initialGraph(task,references.length>0);
  graph=graph.map(item=>item.role==='visual'&&item.errorCode==='capability_unavailable'?{...item,state:'queued' as const,errorCode:null,revision:item.revision+1}:item);
  if(references.length&&!graph.some(item=>item.id==='source')){
    const sourceNode=initialGraph(task)[0]!;
    graph=[sourceNode,...graph.map(item=>item.id==='plan'?{...item,dependsOn:['source']}:item)];
  }
  run.orchestration=references.length?updateTask(graph,'source','completed',activeSource.id):graph;
  run.orchestration=updateTask(run.orchestration,'plan','queued');
  await saveGraph(client,run.church_id,run.id,run.orchestration);
  await releasePending(client,run);run.tokens_reserved=0;
  const scopedTask=conversationOnly?`Answer this question about the saved studies. This is conversation only: preserve the entire supplied plan and never claim to create, edit, approve or publish anything. ${task}`:run.sequential&&run.intent_confirmed?`Discuss and revise ONLY day ${run.mapping.length+1}. Preserve the number of days and all other day plans exactly. Respond to this feedback in the revised objective/direction or questions: ${task}`:task;
  const request=prepareWorkflowRequest({kind:'plan',originalRequest:run.conversation_source?(run.messages.find(message=>message.role==='user')?.text.split('\n')[0]??task):(run.messages.find(message=>message.role==='user')?.text??task),clarificationOnly:(!run.series_id&&!run.create_series&&!run.conversation_source)||!references.length,conversationOnly,task:scopedTask,sourceId:activeSource.id,sourceText:workflowVideoSourceText(activeSource,videos.sources),allowedReferences:references,videoTeaching:videos.sources.length?videoTeachingContext(videos.sources):undefined,profile:run.profile,timeZone:run.time_zone,referenceSunday:String(run.reference_sunday),plan:run.plan,date:null,history:run.conversation_source?run.messages.slice(-8).map((message,index)=>({role:message.role,text:message.role==='user'?(index===0?'Original user notes and requirements are provided in sourceText.':message.text):(message.text.length>1000?message.text.slice(0,650)+'\n[Earlier reply shortened]\n'+message.text.slice(-300):message.text)})):run.messages.slice(-8)});
  const explicitImage=/\b(?:generate|create|make|include|add|replace|edit)\b.{0,120}\b(?:image|visual|illustration|picture)\b/i.test(task);
  const explicitMove=/\b(?:move|reschedule|change (?:the )?date)\b/i.test(task);
  const explicitReview=/\b(?:prepare|request|submit)\b.{0,80}\b(?:review|approval|publication)\b/i.test(task);
  const explicitPublish=/\bpublish\b/i.test(task);
  const explicitActivity=/\b(?:add|create|make|include|replace)\b.{0,80}\b(?:quiz|matching|activity|review questions?)\b/i.test(task);
  const explicitResearch=/\b(?:research|compare|reconcile|investigate)\b/i.test(task);
  const selectedDate=run.selected_content_id?(await client.query('SELECT s.local_date::text AS date FROM aggregates a JOIN slots s ON s.church_id=a.church_id AND s.id=a.slot_id WHERE a.church_id=$1 AND a.id=$2',[run.church_id,run.selected_content_id])).rows[0]?.date as string|undefined:undefined;
  const namedDate=explicitStudyDate(task,selectedDate?Number(selectedDate.slice(0,4)):DateTime.fromISO(String(run.reference_sunday),{zone:run.time_zone}).year);
  const allowedDates=[...new Set([...task.matchAll(/\b\d{4}-\d{2}-\d{2}\b/g)].map(match=>match[0]).concat(namedDate?[namedDate]:[],selectedDate?[selectedDate]:[]))].filter(date=>{const parsed=Date.parse(date+'T00:00:00Z');return Number.isFinite(parsed)&&new Date(parsed).toISOString().slice(0,10)===date;}).slice(0,21);
  const managerEnabled=process.env.STUDY_COWRITER_MANAGER_ENABLED==='true'&&activeSource.allowed_references.length>0&&(!conversationOnly||explicitImage||explicitMove||explicitResearch||run.mapping.length>0&&(explicitReview||explicitPublish||explicitActivity));
  const previousLedger=managerLedgerSchema.parse(run.manager_ledger);
  const managerRetry=managerEnabled&&['failed','paused_conflict'].includes(run.state);
  const rounds=managerEnabled?previousLedger.rounds+1:previousLedger.rounds;
  const stalls=managerRetry?previousLedger.stalls+1:previousLedger.stalls;
  demand(!managerEnabled||rounds<=12,422,'manager_round_limit','This Co-Writer request reached its planning limit. Start a new request.');
  demand(!managerRetry||stalls<=3,422,'manager_stall_limit','This Co-Writer request failed repeatedly. Start a new request after reviewing the cause.');
  const allowedStudyIds=[...new Set([...run.mapping.map(item=>item.contentId),...(run.selected_content_id?[run.selected_content_id]:[])])];
  const selectedStudies=[...run.mapping.map(item=>({id:item.contentId,date:item.date,title:run.plan?.days.find(day=>day.date===item.date)?.title??'Saved study'})),...(run.selected_content_id&&selectedDate?[{id:run.selected_content_id,date:selectedDate,title:'Selected scheduled study'}]:[])];
  const managerTask=!conversationOnly&&run.conversation_source?[...run.messages.filter(message=>message.role==='user').map(message=>message.text),task].join('\n').slice(0,2000):task;
  const managerRequest:ManagerJobRequest={input:{request:managerTask,history:run.messages.slice(-8).map(message=>({role:message.role,text:message.text.slice(0,1000)})),scope:{selectedStudyId:run.selected_content_id,seriesId:run.series_id,allowedStudyIds,allowedSourceIds:[activeSource.id],allowedDates,explicitPublishIntent:explicitPublish},selectedStudies,teachingProfile:run.profile.slice(0,4000),selectedWriteFallback:!!run.selected_content_id},reservation:13200};
  await reserveJobs(client,run,managerEnabled?[{kind:'manager',date:null,request:managerRequest},{kind:'plan',date:null,request}]:[{kind:'plan',date:null,request}]);
  await client.query("UPDATE study_workflows SET state='plan_queued',confirmation=NULL,error=NULL,manager_plan=NULL,manager_ledger=$4::jsonb,messages=messages||$3::jsonb,updated_at=now() WHERE church_id=$1 AND id=$2",[run.church_id,run.id,JSON.stringify([{role:'user',text:task}]),JSON.stringify({rounds,stalls,completed:[]})]);
}
export async function reviewPlan(client:PoolClient,member:Membership,run:WorkflowRow,plan:WorkflowPlan) {
  workflowPermission(member);demand(['direction_review','awaiting_generation_confirmation','failed','canceled','paused_conflict'].includes(run.state),409,'workflow_state','Wait or cancel before changing the plan');
  demand(!(await client.query("SELECT 1 FROM study_workflow_jobs WHERE church_id=$1 AND run_id=$2 AND state='running'",[run.church_id,run.id])).rowCount,409,'workflow_busy','A submitted call is still running');
  demand(!run.sequential||run.intent_confirmed,409,'intent_required','Confirm the request understanding before reviewing a day');
  assertGuidedPlan(run,plan);
  const source=await boundSource(client,run);
  const videos=await confirmedWorkflowVideos(client,member,run);
  validateWorkflowPlan(plan,workflowReferences(source,videos),run.time_zone);validateWorkflowDates(run,pendingPlan(run,plan));
  run.orchestration=updateTask(plannedGraph(run.orchestration??[],plan.days.map(day=>day.date)),'calendar','completed',hash(canonical(plan.days.map(day=>day.date))));
  await saveGraph(client,run.church_id,run.id,run.orchestration);
  await releasePending(client,run);
  if(run.sequential)await client.query('UPDATE study_workflows SET messages=messages||$3::jsonb WHERE church_id=$1 AND id=$2',[run.church_id,run.id,JSON.stringify([{role:'user',text:`Reviewed day ${run.mapping.length+1}: ${plan.days[run.mapping.length]!.title} (${plan.days[run.mapping.length]!.date}). Objective: ${plan.days[run.mapping.length]!.objective}. References: ${plan.days[run.mapping.length]!.references.join(', ')}. Audience: ${plan.direction.audience}. Takeaway: ${plan.direction.takeaway}. Depth: ${plan.direction.depth}. Translation: ${plan.direction.translation}. Illustrations: ${plan.direction.illustrations}. Application: ${plan.direction.application}.`},{role:'assistant',text:`Please confirm creation of day ${run.mapping.length+1} only. The remaining days will wait for their own review and confirmation.`}])]);
  const version=run.version+1;
  await client.query('INSERT INTO study_workflow_plans(church_id,id,run_id,actor_id,version,payload,sha256) VALUES($1,$2,$3,$4,$5,$6,$7)',[run.church_id,randomUUID(),run.id,member.userId,version,JSON.stringify(plan),hash(canonical(plan))]);
  await client.query("UPDATE study_workflows SET state='awaiting_generation_confirmation',version=$3,plan=$4,confirmation=NULL,error=NULL,updated_at=now() WHERE church_id=$1 AND id=$2",[run.church_id,run.id,version,JSON.stringify(plan)]);
}
export async function confirmWorkflow(client:PoolClient,member:Membership,run:WorkflowRow,input:{planHash:string;sourceHash:string;profileHash:string},grounding?:ScriptureGrounding,groupId?:string) {
  workflowPermission(member);demand(run.source_reviewed||grounding?.kind==='verified_scripture',422,'source_review_required','Review and confirm the conversation notes before creating studies');demand(run.state==='awaiting_generation_confirmation'&&run.plan,409,'direction_required','Review and save the direction before generating');
  demand(input.planHash===hash(canonical(run.plan))&&input.sourceHash===run.source_hash&&input.profileHash===run.profile_hash,409,'confirmation_stale','The plan, source or teaching profile changed. Review the current version.');
  const source=await boundSource(client,run);validateWorkflowDates(run,pendingPlan(run,run.plan));
  if(grounding) demand(!run.sequential&&scriptureWorkflowSource(run.plan.days.flatMap(day=>day.references)).text===source.text,409,'source_changed','Verified Scripture changed. Ask for a new preview.');
  if(groupId) await managesGroup(client,member,run.church_id,groupId);
  demand(!run.sequential||run.intent_confirmed,409,'intent_required','Confirm your request first');
  const targets=run.sequential?run.plan.days.slice(run.mapping.length,run.mapping.length+1):run.plan.days;
  demand(targets.length>0,409,'workflow_complete','No remaining day to create');
  const activity=run.orchestration.find(task=>task.id==='activity'&&task.errorCode!=='capability_unavailable');
  const matchingRequested=!!activity?.label.includes('matching');const quizRequested=!!activity&&!matchingRequested;
  const videos=await confirmedWorkflowVideos(client,member,run);
  const priorUse=await usedVideoCandidates(client,run);
  const jobs=targets.map(day=>({date:day.date,kind:'day' as const,request:prepareWorkflowRequest({kind:'day',task:`Write the complete study for ${day.date}. Objective: ${day.objective}${grounding ? ' The source is verified KJV Scripture. Ground the study directly in the passage and the supplied church guidance. Do not attribute it to a sermon.' : ''}`,sourceId:source.id,sourceText:workflowVideoSourceText(source,videos),videoTeaching:videos.length?videoTeachingContext(videos):undefined,videoOptions:workflowVideoOptions(run,day,videos,priorUse),allowedReferences:day.references,profile:run.profile,timeZone:run.time_zone,referenceSunday:String(run.reference_sunday),plan:run.plan,date:day.date,history:[],quizRequested,matchingRequested},3000)}));
  await reserveJobs(client,run,jobs);
  const selectedBaseRevisionId=run.selected_content_id&&run.video_source_ids?.length?(await loadAggregate(client,run.church_id,run.selected_content_id,'content')).head_revision_id:undefined;
  await client.query("UPDATE study_workflows SET state='queued',confirmation=$3,error=NULL,updated_at=now() WHERE church_id=$1 AND id=$2",[run.church_id,run.id,JSON.stringify({...input,version:run.version,actorId:member.userId,at:new Date().toISOString(),selectedBaseRevisionId,grounding,groupId})]);
  if(run.sequential)await client.query('UPDATE study_workflows SET messages=messages||$3::jsonb WHERE church_id=$1 AND id=$2',[run.church_id,run.id,JSON.stringify([{role:'user',text:`I confirm the reviewed plan and authorize creating day ${run.mapping.length+1} only: ${targets[0]!.date}.`}])]);
  await audit(client,run.church_id,member.userId,'workflow.generation_confirmed',run.id,{planHash:input.planHash,dates:targets.map(day=>day.date)});
}
export async function cancelWorkflow(client:PoolClient,member:Membership,run:WorkflowRow) {
  workflowPermission(member);
  if(run.manager_plan){
    const ledger=managerLedgerSchema.parse(run.manager_ledger);
    const canceled=new Set(ledger.canceled??[]);
    for(const task of run.manager_plan.tasks.filter(item=>item.action==='generate_image'&&!ledger.completed.includes(item.id))){
      for(const artifact of ledger.artifacts?.filter(item=>item.taskId===task.id)??[]){
        const stopped=await client.query("UPDATE study_image_tasks SET state='canceled',updated_at=now() WHERE church_id=$1 AND id=$2 AND actor_id=$3 AND state IN ('queued','running') RETURNING id",[run.church_id,artifact.artifactId,member.userId]);
        if(stopped.rowCount){
          canceled.add(task.id);
          for(const dependent of run.manager_plan.tasks.filter(item=>item.action==='attach_image'&&item.dependsOn.includes(task.id)))canceled.add(dependent.id);
          await audit(client,run.church_id,member.userId,'study_image.canceled',artifact.artifactId,{workflowId:run.id});
        }
      }
    }
    if(canceled.size!==(ledger.canceled??[]).length){
      const next=managerLedgerSchema.parse({...ledger,canceled:[...canceled]});
      await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[run.church_id,run.id,JSON.stringify(managerLedgerSchema.parse({...next,synthesis:synthesizeManagerLedger(run.manager_plan,next)}))]);
    }
  }
  if(['drafts_saved','partially_completed'].includes(run.state))return;
  await releasePending(client,run);
  await saveGraph(client,run.church_id,run.id,markOpenTasks(run.orchestration??[],'canceled','user_canceled'));
  await client.query("UPDATE study_workflows SET state='canceled',confirmation=NULL,error=NULL,updated_at=now() WHERE church_id=$1 AND id=$2",[run.church_id,run.id]);
}
export async function retryWorkflow(client:PoolClient,member:Membership,run:WorkflowRow) {
  if(['failed','paused_conflict'].includes(run.state)&&!run.plan&&!run.confirmation){
    const message=run.messages.findLast(item=>item.role==='user');demand(message,409,'retry_unavailable','Send a message to begin the conversation');
    await queuePlan(client,member,run,message.text);return;
  }
  workflowPermission(member);demand(['failed','paused_conflict'].includes(run.state)&&run.confirmation&&run.plan,409,'retry_unavailable','Revise and reconfirm the plan when direction or dates changed');
  await boundSource(client,run);validateWorkflowDates(run,pendingPlan(run,run.plan));
  demand(!(await client.query("SELECT 1 FROM study_workflow_jobs WHERE church_id=$1 AND run_id=$2 AND state IN ('pending','running')",[run.church_id,run.id])).rowCount,409,'workflow_busy','Work is already pending');
  const existing=(await client.query("SELECT DISTINCT ON (j.local_date) j.*,j.local_date::text AS local_date FROM study_workflow_jobs j WHERE church_id=$1 AND run_id=$2 AND kind='day' AND run_version=$3 ORDER BY j.local_date,j.created_at DESC,j.id DESC",[run.church_id,run.id,run.version])).rows as JobRow[];
  const source=await boundSource(client,run);
  const targets=run.sequential?run.plan.days.slice(run.mapping.length,run.mapping.length+1):run.plan.days;
  const activity=run.orchestration.find(task=>task.id==='activity'&&task.errorCode!=='capability_unavailable');
  const matchingRequested=!!activity?.label.includes('matching');const quizRequested=!!activity&&!matchingRequested;
  const videos=await confirmedWorkflowVideos(client,member,run);
  const priorUse=await usedVideoCandidates(client,run);
  const pending=targets.filter(day=>!existing.some(job=>job.local_date===day.date&&job.state==='completed')).map(day=>({date:day.date,kind:'day' as const,request:prepareWorkflowRequest({kind:'day',task:`Write the complete study for ${day.date}. Objective: ${day.objective}`,sourceId:source.id,sourceText:workflowVideoSourceText(source,videos),videoTeaching:videos.length?videoTeachingContext(videos):undefined,videoOptions:workflowVideoOptions(run,day,videos,priorUse),allowedReferences:day.references,profile:run.profile,timeZone:run.time_zone,referenceSunday:String(run.reference_sunday),plan:run.plan,date:day.date,history:[],quizRequested,matchingRequested},3000)}));
  await saveGraph(client,run.church_id,run.id,requeueFailedTasks(run.orchestration??[]));
  if(pending.length)await reserveJobs(client,run,pending);
  await client.query("UPDATE study_workflows SET state='queued',error=NULL,updated_at=now() WHERE church_id=$1 AND id=$2",[run.church_id,run.id]);
}

async function commitDrafts(client:PoolClient,member:Membership,run:WorkflowRow) {
  const authority=(await client.query('SELECT capabilities,active FROM memberships WHERE church_id=$1 AND user_id=$2 FOR SHARE',[run.church_id,member.userId])).rows[0];
  demand(authority?.active,403,'workflow_authority','Your church access changed before saving');workflowPermission({userId:member.userId,capabilities:authority.capabilities});
  await client.query('SELECT church_id FROM provider_budgets WHERE church_id=$1 FOR SHARE',[run.church_id]);
  demand(run.plan&&run.confirmation&&run.confirmation.version===run.version&&run.confirmation.planHash===hash(canonical(run.plan))&&run.confirmation.sourceHash===run.source_hash&&run.confirmation.profileHash===run.profile_hash,409,'confirmation_stale','Confirmation no longer matches the plan');
  const source=await boundSource(client,run);validateWorkflowDates(run,pendingPlan(run,run.plan));
  const grounding=run.confirmation.grounding;
  if(grounding) demand(scriptureWorkflowSource(run.plan.days.flatMap(day=>day.references)).text===source.text,409,'source_changed','Verified Scripture changed. Ask for a new preview.');
  if(run.confirmation.groupId) await managesGroup(client,member,run.church_id,run.confirmation.groupId);
  const videos=await confirmedWorkflowVideos(client,member,run);
  const priorUse=await usedVideoCandidates(client,run);
  const videosPreviouslyUsed=priorUse.size;
  const jobs=(await client.query("SELECT DISTINCT ON (j.local_date) j.*,j.local_date::text AS local_date FROM study_workflow_jobs j WHERE church_id=$1 AND run_id=$2 AND kind='day' AND run_version=$3 ORDER BY j.local_date,j.created_at DESC,j.id DESC",[run.church_id,run.id,run.version])).rows as JobRow[];
  const targets=run.sequential?run.plan.days.slice(run.mapping.length,run.mapping.length+1):run.plan.days;
  demand(jobs.length===targets.length&&jobs.every(job=>job.state==='completed'&&job.result),409,'incomplete_batch','Every day must be complete before saving');
  if(!run.series_id){
    demand(run.create_series&&(run.source_reviewed||grounding),409,'series_required','Review the source and confirm creation of a new series');
    const seriesId=randomUUID();await client.query('INSERT INTO series(church_id,id,title,week_anchor,time_zone) VALUES($1,$2,$3,$4,$5)',[run.church_id,seriesId,run.plan.theme,run.plan.days[0]!.date,run.time_zone]);
    await client.query('UPDATE study_workflows SET series_id=$3 WHERE church_id=$1 AND id=$2',[run.church_id,run.id,seriesId]);run.series_id=seriesId;
  }
  const mapping:WorkflowSummary['mapping']=[...run.mapping];
  for(const day of targets){
    const videosUsedBeforeDay=priorUse.size;
    const activity=run.orchestration.find(task=>task.id==='activity'&&task.errorCode!=='capability_unavailable');
    const dayResult=jobs.find(job=>job.local_date===day.date)!.result as WorkflowModelResult;
    const proposal=validateCompleteDay(dayResult.value,day.date,source.id,day.references,!!activity&&!activity.label.includes('matching'),!!activity?.label.includes('matching'));
    const snapshot=[grounding ? {id:source.id,kind:'verified_scripture',payloadHash:source.sha256,workflowId:run.id,planHash:run.confirmation.planHash,
      conversationPlanId:grounding.conversationPlanId,passages:scriptureWorkflowSource(day.references).passages} :
      {id:source.id,kind:'workflow_outline',payloadHash:source.sha256,workflowId:run.id,planHash:run.confirmation.planHash,rights:{confirmed:true,attestedBy:run.actor_id}},...videos.map(video=>({id:video.id,kind:'youtube_analysis',analysisProvenance:video.analysis?.provenance,payloadHash:run.video_evidence[video.id],workflowId:run.id,planHash:run.confirmation!.planHash,rights:{confirmed:true,attestedBy:run.actor_id}}))];
    const calendar={localDate:day.date,localTime:run.local_time,timeZone:run.time_zone};
    const reading=day.references.map(reference=>resolveKjv(reference)).find(Boolean);
    demand(!!reading,422,'kjv_reference_required','Choose a valid KJV passage of up to 30 verses before saving this study');
    const generated=grounding?preserveScriptureDraftFields(proposal.content,day.references):proposal.content;
    const content={...generated,title:grounding?day.title:proposal.content.title,audience:run.plan.direction.audience,scriptureReading:{...reading,featuredVerse:reading.verses[0]!.number}};
    let slotId:string,planId:string,saved:Awaited<ReturnType<typeof saveRevision>>;
    if(run.selected_content_id){
      const selected=await loadAggregate(client,run.church_id,run.selected_content_id,'content',true);await requireEditor(client,selected,member);
      demand(!run.confirmation.selectedBaseRevisionId||selected.head_revision_id===run.confirmation.selectedBaseRevisionId,409,'base_revision_changed','The study changed during generation. Review the current draft before regenerating.');
      if(run.confirmation.selectedBaseRevisionId)demand(['draft','changes_requested'].includes(selected.status)&&!selected.live_publication_id,409,'study_not_editable','The study is no longer an unpublished editable draft.');
      const slot=(await client.query('SELECT id,local_date::text AS date FROM slots WHERE church_id=$1 AND id=$2 FOR SHARE',[run.church_id,selected.slot_id])).rows[0];
      demand(slot?.date===day.date,409,'selected_date_changed','The selected study date changed. Review the current schedule before saving.');
      demand(!!selected.plan_id,409,'selected_plan_missing','The selected study is no longer linked to its lesson plan. Reload before saving.');
      slotId=slot.id;planId=selected.plan_id;
      const prior=(await client.query('SELECT source_snapshot FROM revisions WHERE church_id=$1 AND id=$2',[run.church_id,selected.head_revision_id])).rows[0]?.source_snapshot??[];
      const enhanced=await applyVideoSelections(client,member,run.church_id,selected.id,content,videos,dayResult.videoSelections??[],priorUse);
      saved=await saveRevision(client,selected,member,{baseRevisionId:selected.head_revision_id,payload:enhanced,sourceSnapshot:[...prior,...snapshot]});
    }else{
      slotId=randomUUID();planId=randomUUID();
      await client.query('INSERT INTO slots(church_id,id,series_id,local_date,local_time,time_zone,assignee_ids) VALUES($1,$2,$3,$4,$5,$6,$7)',[run.church_id,slotId,run.series_id,day.date,run.local_time,run.time_zone,[run.assignee_id]]);
      await client.query("INSERT INTO aggregates(church_id,id,kind,slot_id) VALUES($1,$2,'plan',$3)",[run.church_id,planId,slotId]);
      const planRevision=await insertRevision(client,{churchId:run.church_id,aggregateId:planId,kind:'plan',number:1,authorId:member.userId,payload:{...blankPlan(),title:day.title,primaryScripture:{reference:day.references[0],translation:run.plan.direction.translation},learningObjective:day.objective,outline:[day.theme],discussionQuestion:proposal.content.discussionQuestion},calendar,sourceSnapshot:snapshot});
      await client.query('UPDATE aggregates SET head_revision_id=$3 WHERE church_id=$1 AND id=$2',[run.church_id,planId,planRevision]);
      const created=await createContent(client,await loadAggregate(client,run.church_id,planId),member);
      const enhanced=await applyVideoSelections(client,member,run.church_id,created.id,content,videos,dayResult.videoSelections??[],priorUse);
      saved=await saveRevision(client,await loadAggregate(client,run.church_id,created.id),member,{baseRevisionId:created.headRevisionId,payload:enhanced,sourceSnapshot:snapshot});
    }
    if(run.confirmation.groupId) await assignGroupStudy(client,member,run.church_id,run.confirmation.groupId,saved.id,false);
    const reviewId=randomUUID();
    const addedVideo=priorUse.size>videosUsedBeforeDay;
    const checks=[{code:grounding?'references_in_verified_scripture':'references_in_reviewed_source',passed:true},{code:'verified_kjv_reading',passed:true},{code:'required_study_fields',passed:true},{code:'source_snapshot_bound',passed:true},...(addedVideo?[{code:'video_ranges_bound_to_reviewed_source_evidence',passed:true}]:[]),...(proposal.content.quiz?[{code:'quiz_structure_and_reference_valid',passed:true}]:[]),...(proposal.content.matching?[{code:'matching_structure_and_reference_valid',passed:true}]:[])];
    await client.query('INSERT INTO study_workflow_reviews(church_id,id,run_id,actor_id,content_id,revision_id,local_date,checks,warning_count) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[run.church_id,reviewId,run.id,run.actor_id,saved.id,saved.headRevisionId,day.date,JSON.stringify(checks),proposal.warnings.length]);
    mapping.push({date:day.date,slotId,planId,contentId:saved.id,revisionId:saved.headRevisionId});
    run.orchestration=updateTask(run.orchestration??[],`draft:${day.date}`,'completed',saved.headRevisionId);
    if(proposal.content.quiz||proposal.content.matching)run.orchestration=updateTask(run.orchestration,'activity','completed',saved.headRevisionId);
    run.orchestration=updateTask(run.orchestration,`memory:${day.date}`,'completed',reading.digest);
    run.orchestration=updateTask(run.orchestration,`theology:${day.date}`,'waiting_for_approval',reviewId);
  }
  if(run.orchestration.some(task=>task.id==='publish'))run.orchestration=updateTask(run.orchestration,'publish','waiting_for_approval');
  await saveGraph(client,run.church_id,run.id,run.orchestration??[]);
  const done=mapping.length===run.plan.days.length;
  let managerPending=0;let managerFailed=0;
  if(run.manager_plan){
    const ledger=managerLedgerSchema.parse(run.manager_ledger);
    const completed=new Set(ledger.completed);
    const artifacts=[...(ledger.artifacts??[])];
    for(const task of run.manager_plan.tasks){
      if(completed.has(task.id)||!task.dependsOn.every(id=>completed.has(id)))continue;
      if(['draft_study','revise_study'].includes(task.action)&&done&&(task.targetId===null||task.targetId===run.selected_content_id)){
        for(const item of mapping.filter(item=>!task.targetId||item.contentId===task.targetId))if(!artifacts.some(artifact=>artifact.taskId===task.id&&artifact.artifactId===item.revisionId))artifacts.push({taskId:task.id,artifactId:item.revisionId});
        completed.add(task.id);
      }
      if(task.action==='create_activity'&&done&&(task.targetId===null||task.targetId===run.selected_content_id)&&mapping.some(item=>!task.targetId||item.contentId===task.targetId)){
        for(const item of mapping.filter(item=>!task.targetId||item.contentId===task.targetId))if(!artifacts.some(artifact=>artifact.taskId===task.id&&artifact.artifactId===item.revisionId))artifacts.push({taskId:task.id,artifactId:item.revisionId});
        completed.add(task.id);
      }
      if(task.action==='check_readiness'&&done&&task.targetId&&task.dependsOn.every(id=>completed.has(id))){
        const item=mapping.find(mapped=>mapped.contentId===task.targetId);
        if(item&&!artifacts.some(artifact=>artifact.taskId===task.id&&artifact.artifactId===item.revisionId))artifacts.push({taskId:task.id,artifactId:item.revisionId});
        if(item)completed.add(task.id);
      }
      if(task.action==='review_theology'&&done&&(task.targetId===null||task.targetId===run.selected_content_id)){
        const reviews=(await client.query('SELECT id FROM study_workflow_reviews WHERE church_id=$1 AND run_id=$2 ORDER BY local_date,id',[run.church_id,run.id])).rows as {id:string}[];
        for(const review of reviews)if(!artifacts.some(artifact=>artifact.taskId===task.id&&artifact.artifactId===review.id))artifacts.push({taskId:task.id,artifactId:review.id});
      }
    }
    managerPending=run.manager_plan.tasks.filter(task=>!completed.has(task.id)).length;
    await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[run.church_id,run.id,JSON.stringify(managerLedgerSchema.parse({...ledger,completed:[...completed],artifacts}))]);
    // Bind each visual to its own saved study, never to the entire series.
    const imageRequest=run.messages.find(message=>message.role==='user')?.text??'';
    if(done&&mapping.length&&/\b(?:generate|create|make|include|add)\b.{0,80}\b(?:image|illustration|picture)\b/i.test(imageRequest)){
      const template=run.manager_plan.tasks.find(item=>item.action==='generate_image'&&item.targetId===null);
      if(template){
        const attach=run.manager_plan.tasks.find(item=>item.action==='attach_image'&&item.dependsOn.includes(template.id));
        const tasks=run.manager_plan.tasks.filter(item=>item.id!==template.id&&item.id!==attach?.id);
        const imageDays=/\bfirst study\b/i.test(imageRequest)?mapping.slice(0,1):mapping;
        for(const [index,item] of imageDays.entries()){
          const imageId=index===0?template.id:`image_day_${index+1}`;
          tasks.push({...template,id:imageId,targetId:item.contentId});
          tasks.push({id:index===0?(attach?.id??'attach_day_1'):`attach_day_${index+1}`,action:'attach_image',targetId:item.contentId,date:null,dependsOn:[imageId]});
        }
        run.manager_plan={...run.manager_plan,tasks};
        await client.query('UPDATE study_workflows SET manager_plan=$3::jsonb WHERE church_id=$1 AND id=$2',[run.church_id,run.id,JSON.stringify(run.manager_plan)]);
      }
      for(const task of run.manager_plan.tasks.filter(item=>item.action==='generate_image'&&mapping.some(day=>day.contentId===item.targetId)&&item.dependsOn.every(id=>completed.has(id))&&!completed.has(item.id)&&!ledger.artifacts?.some(artifact=>artifact.taskId===item.id))){
        const currentPlan=run.manager_plan;
        const boundTarget=task.targetId??mapping[0]!.contentId;
        const boundPlan:NonNullable<WorkflowRow['manager_plan']>={...currentPlan,tasks:currentPlan.tasks.map(item=>item.id===task.id||item.action==='attach_image'&&item.dependsOn.includes(task.id)?{...item,targetId:boundTarget}:item)};
        await client.query('UPDATE study_workflows SET manager_plan=$3::jsonb WHERE church_id=$1 AND id=$2',[run.church_id,run.id,JSON.stringify(boundPlan)]);
        run.manager_plan=boundPlan;
        await client.query('SAVEPOINT manager_initial_image');
        try{
          const savedDay=mapping.find(item=>item.contentId===boundTarget)!;
          const day=run.plan.days.find(item=>item.date===savedDay.date)!;
          await executeManagerImage(client,member,run.church_id,run.id,boundPlan,task.id,{prompt:studyVisualPrompt(day)},`${run.id}:${task.id}`);
          await client.query('RELEASE SAVEPOINT manager_initial_image');
        }catch{
          await client.query('ROLLBACK TO SAVEPOINT manager_initial_image');await client.query('RELEASE SAVEPOINT manager_initial_image');
          const current=managerLedgerSchema.parse((await client.query('SELECT manager_ledger FROM study_workflows WHERE church_id=$1 AND id=$2',[run.church_id,run.id])).rows[0].manager_ledger);
          await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[run.church_id,run.id,JSON.stringify(managerLedgerSchema.parse({...current,failed:[...(current.failed??[]),{taskId:task.id,code:'image_queue_unavailable'}]}))]);
        }
      }
    }
  }
  if(run.manager_plan){
    const current=managerLedgerSchema.parse((await client.query('SELECT manager_ledger FROM study_workflows WHERE church_id=$1 AND id=$2',[run.church_id,run.id])).rows[0].manager_ledger);
    const synthesis=synthesizeManagerLedger(run.manager_plan,current);
    managerPending=synthesis.pending.length;managerFailed=synthesis.failed.length;
    await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[run.church_id,run.id,JSON.stringify(managerLedgerSchema.parse({...current,synthesis}))]);
  }
  const needsFollowup=managerFailed>0||managerPending>0||run.orchestration.some(task=>task.errorCode==='capability_unavailable'||task.id==='publish'&&task.state==='waiting_for_approval');
  const finalState=done?(needsFollowup?'partially_completed':'drafts_saved'):'direction_review';
  const message=done?managerFailed>0?`All confirmed study days are saved. ${managerFailed} Co-Writer action${managerFailed===1?" could":"s could"} not be completed; dependent actions were stopped. Open the specialist status to review what needs attention. Your saved study changes were retained.`:managerPending>0?`All confirmed study days are saved. ${managerPending} planned Co-Writer task${managerPending===1?' remains':'s remain'} pending, including any required human review.`:'All confirmed study days are saved.':`Day ${mapping.length} is saved. Let us review day ${mapping.length+1}. Nothing else will be created until you confirm that day.`;
  const newClipCount=priorUse.size-videosPreviouslyUsed;
  const videoMessage=newClipCount?` Review ${newClipCount} suggested video segment${newClipCount===1?'':'s'} in the saved drafts.`:videos.length?' This step added no video segments.':'';
  await client.query("UPDATE study_workflows SET state=$4,mapping=$3,confirmation=NULL,version=version+1,messages=messages||$5::jsonb,error=NULL,updated_at=now() WHERE church_id=$1 AND id=$2",[run.church_id,run.id,JSON.stringify(mapping),finalState,JSON.stringify([{role:'assistant',text:message+videoMessage}])]);
  await audit(client,run.church_id,member.userId,'workflow.drafts_saved',run.id,{dates:mapping.map(day=>day.date),sourceHash:run.source_hash,planHash:run.confirmation.planHash});
}
async function actorTransaction<T>(database:Database,churchId:string,actorId:string,action:(client:PoolClient)=>Promise<T>) {
  const client=await database.pool.connect();try{await client.query('BEGIN');await client.query("SELECT set_config('app.church_id',$1,true),set_config('app.user_id',$2,true)",[churchId,actorId]);const result=await action(client);await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}
async function settleJob(client:PoolClient,job:JobRow,charged:number,state:string,error:string|null,result:WorkflowModelResult|ManagerPlannerResult|null) {
  const finished=await client.query('UPDATE study_workflow_jobs SET state=$3,charged=$4,error=$5,result=$6,usage=$7,provider_response_id=$8,lease_until=NULL,finished_at=now() WHERE church_id=$1 AND id=$2 AND state=\'running\' RETURNING id',[job.church_id,job.id,state,charged,error,result?JSON.stringify(result):null,result?JSON.stringify(result.usage):null,result?.responseId??null]);
  if(!finished.rowCount)return;
  await client.query('UPDATE provider_budgets SET reserved_tokens=reserved_tokens-$3,charged_tokens=charged_tokens+$4 WHERE church_id=$1 AND period=$2 AND reserved_tokens>=$3',[job.church_id,job.period,job.reservation,charged]);
  await client.query('UPDATE study_workflows SET tokens_reserved=tokens_reserved-$3,tokens_used=tokens_used+$4,updated_at=now() WHERE church_id=$1 AND id=$2',[job.church_id,job.run_id,job.reservation,charged]);
}
export async function runStudyWorkflows(database:Database,runtime:WorkflowRuntime=studyWorkflowConfig) {
  await database.pool.query('SELECT cleanup_study_workflows()');
  let config:OpenAIConfig;try{config=runtime();}catch{return {steps:0};}
  const actors=(await database.pool.query('SELECT * FROM study_workflow_actors()')).rows as {church_id:string;actor_id:string}[];
  let steps=0;
  for(const owner of actors){
    // Expired leases never submit inference automatically again.
    await actorTransaction(database,owner.church_id,owner.actor_id,async client=>{
      const expired=(await client.query("SELECT *,local_date::text AS local_date FROM study_workflow_jobs WHERE church_id=$1 AND state='running' AND lease_until<now() FOR UPDATE",[owner.church_id])).rows as JobRow[];
      for(const job of expired){await settleJob(client,job,job.reservation,'submission_unknown','Worker interrupted. Submitted inference was not automatically retried.',null);const current=(await client.query('SELECT orchestration FROM study_workflows WHERE church_id=$1 AND id=$2',[job.church_id,job.run_id])).rows[0];if(current&&job.kind!=='manager')await saveGraph(client,job.church_id,job.run_id,updateTask(current.orchestration??[],job.kind==='plan'?'plan':`draft:${job.local_date}`,'failed',undefined,'submission_unknown'));await client.query("UPDATE study_workflows SET state='failed',error='A submitted step was interrupted. Retry explicitly after reviewing usage.' WHERE church_id=$1 AND id=$2 AND state NOT IN ('canceled','erased','drafts_saved')",[job.church_id,job.run_id]);}
    });
    let job:JobRow|null;
    try{
      job=await database.transaction(owner.church_id,owner.actor_id,async(client,member)=>{
        workflowPermission(member);
        const runRow=(await client.query("SELECT id FROM study_workflows WHERE church_id=$1 AND state IN ('plan_queued','queued','generating') AND expires_at>now() ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1",[owner.church_id])).rows[0];
        if(!runRow)return null;const run=await workflowRun(client,owner.church_id,runRow.id);await boundSource(client,run);
        await confirmedWorkflowVideos(client,member,run);
        if(run.confirmation&&run.plan)validateWorkflowDates(run,pendingPlan(run,run.plan));
        const next=(await client.query("SELECT j.*,j.local_date::text AS local_date FROM study_workflow_jobs j WHERE church_id=$1 AND run_id=$2 AND run_version=$3 AND state='pending' ORDER BY CASE j.kind WHEN 'manager' THEN 0 WHEN 'plan' THEN 1 ELSE 2 END,j.created_at,j.local_date,j.id FOR UPDATE SKIP LOCKED LIMIT 1",[owner.church_id,run.id,run.version])).rows[0] as JobRow|undefined;
        if(!next){if(run.confirmation){await commitDrafts(client,member,run);}return null;}
        const taskId=next.kind==='plan'?'plan':`draft:${next.local_date}`;
        demand(next.kind==='manager'||!run.orchestration?.length||readyToRun(run.orchestration,taskId),409,'task_dependencies','The required source, plan or calendar check has not completed');
        const budget=(await client.query('SELECT * FROM provider_budgets WHERE church_id=$1 FOR UPDATE',[owner.church_id])).rows[0];
        demand(budget&&budget.charged_tokens+budget.reserved_tokens<=budget.monthly_limit,422,'budget_changed','The church allowance was reduced. Review the workflow before continuing.');
        demand((await client.query('SELECT reserve_cowriter_allowance() AS allowed')).rows[0].allowed,429,'daily_limit','The daily model-call allowance has been reached.');
        demand(run.attempts<32,422,'workflow_attempt_limit','Workflow inference attempt limit reached');
        await client.query("UPDATE study_workflow_jobs SET state='running',lease_until=now()+interval '2 minutes' WHERE church_id=$1 AND id=$2",[next.church_id,next.id]);
        if(next.kind!=='manager')await saveGraph(client,run.church_id,run.id,updateTask(run.orchestration??[],taskId,'running'));
        await client.query("UPDATE study_workflows SET attempts=attempts+1,state=$3,updated_at=now() WHERE church_id=$1 AND id=$2",[run.church_id,run.id,next.kind==='plan'?'planning':'generating']);
        return next;
      });
    }catch(error){
      const code=(error as {code?:string}).code;if(code==='23505')continue;
      if(code&&/^[A-Z0-9]{5}$/.test(code))console.error('Study workflow claim failed',code,(error as {routine?:string}).routine??'');
      await actorTransaction(database,owner.church_id,owner.actor_id,async client=>{
        const runs=(await client.query("SELECT * FROM study_workflows WHERE church_id=$1 AND state IN ('plan_queued','planning','queued','generating') FOR UPDATE",[owner.church_id])).rows as WorkflowRow[];
        for(const run of runs){await releasePending(client,run);await saveGraph(client,run.church_id,run.id,markOpenTasks(run.orchestration??[],'failed','workflow_conflict'));await client.query("UPDATE study_workflows SET state='paused_conflict',error=$3 WHERE church_id=$1 AND id=$2",[run.church_id,run.id,error instanceof Error&&'statusCode' in error?error.message:'Workflow access or calendar state changed; review before retrying.']);}
      });continue;
    }
    if(!job)continue;steps++;
    let result:WorkflowModelResult|ManagerPlannerResult|null=null;let failure:string|null=null;let charged=job.reservation;
    try{result=job.kind==='manager'?await new CowriterManagerPlanner(config).plan((job.prepared as ManagerJobRequest).input):await new WorkflowModel(config).generate(job.prepared as WorkflowModelRequest);charged=result.usage.inputTokens+result.usage.outputTokens;demand(charged<=job.reservation,502,'usage_exceeded','Provider usage exceeded its conservative reservation');}catch(error){failure=error instanceof Error&&'statusCode' in error?error.message:'Generation failed; no draft set was saved. Retry only after reviewing the failed step.';const usage=(error as {usage?:{inputTokens:number;outputTokens:number}}).usage;if(usage&&Number.isSafeInteger(usage.inputTokens)&&Number.isSafeInteger(usage.outputTokens)&&usage.inputTokens+usage.outputTokens<=job.reservation)charged=usage.inputTokens+usage.outputTokens;}
    const currentJob=job;
    try{
      await database.transaction(job.church_id,job.actor_id,async(client,member)=>{
        workflowPermission(member);const run=await workflowRun(client,currentJob.church_id,currentJob.run_id);
        const live=(await client.query('SELECT state FROM study_workflow_jobs WHERE church_id=$1 AND id=$2 FOR UPDATE',[currentJob.church_id,currentJob.id])).rows[0];if(live?.state!=='running')return;
        if(run.state==='canceled'||run.version!==currentJob.run_version){await settleJob(client,currentJob,charged,'canceled',null,null);return;}
        await boundSource(client,run);
        await confirmedWorkflowVideos(client,member,run);
        if(failure||!result){await settleJob(client,currentJob,charged,charged===currentJob.reservation?'submission_unknown':'failed',failure,null);await releasePending(client,run);if(currentJob.kind!=='manager')await saveGraph(client,run.church_id,run.id,updateTask(run.orchestration??[],currentJob.kind==='plan'?'plan':`draft:${currentJob.local_date}`,'failed',undefined,'generation_failed'));await client.query("UPDATE study_workflows SET state=$4,error=$3 WHERE church_id=$1 AND id=$2",[run.church_id,run.id,failure,currentJob.kind==='manager'?'failed':(currentJob.prepared as WorkflowModelRequest).input.conversationOnly?(run.orchestration.some(task=>task.errorCode==='capability_unavailable'||task.id==='publish')?'partially_completed':'drafts_saved'):'failed']);return;}
        if(currentJob.kind==='manager'){
          const managerResult=result as ManagerPlannerResult;
          const managerRequest=(currentJob.prepared as ManagerJobRequest).input;
          validateManagerPlan(managerResult.plan,managerRequest.scope);
          const explicitImage=initialGraph(managerRequest.request).some(task=>task.role==='visual');
          const explicitMove=/\b(?:move|reschedule|change (?:the )?date)\b/i.test(managerRequest.request);
          const explicitActivity=/\b(?:add|create|make|include|replace)\b.{0,80}\b(?:quiz|matching|activity|review questions?)\b/i.test(managerRequest.request);
          demand(explicitImage||!managerResult.plan.tasks.some(task=>task.action==='generate_image'),422,'image_intent_required','Image generation requires an explicit user request');
          demand(explicitMove||!managerResult.plan.tasks.some(task=>task.action==='move_study'),422,'move_intent_required','Moving a study requires an explicit user request');
          demand(explicitActivity||!managerResult.plan.tasks.some(task=>task.action==='create_activity'),422,'activity_intent_required','Creating an activity requires an explicit user request');
          const completed:string[]=[];const artifacts:{taskId:string;artifactId:string}[]=[];
          for(let pass=0;pass<managerResult.plan.tasks.length;pass++){
            let progressed=false;
            for(const task of managerResult.plan.tasks){
              if(completed.includes(task.id)||!['read_source','read_study','search_approved_studies','read_calendar','check_readiness','verify_scripture','review_theology'].includes(task.action)||!task.dependsOn.every(id=>completed.includes(id)))continue;
              if(task.action==='review_theology')await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[run.church_id,run.id,JSON.stringify(managerLedgerSchema.parse({...managerLedgerSchema.parse(run.manager_ledger),completed,artifacts}))]);
              const read=task.action==='verify_scripture'?await executeManagerScriptureCheck(client,member,run.church_id,run.id,managerResult.plan,task.id):task.action==='review_theology'?await executeManagerTheologyReview(client,member,run.church_id,run.id,managerResult.plan,task.id):await executeManagerRead(client,member,run.church_id,managerResult.plan,task.id);
              completed.push(task.id);artifacts.push({taskId:task.id,artifactId:read.artifactId});progressed=true;
            }
            if(!progressed)break;
          }
          await settleJob(client,currentJob,charged,'completed',null,managerResult);
          const priorLedger=managerLedgerSchema.parse(run.manager_ledger);
          await client.query('UPDATE study_workflows SET manager_plan=$3::jsonb,manager_ledger=$4::jsonb,state=\'plan_queued\',updated_at=now() WHERE church_id=$1 AND id=$2',[run.church_id,run.id,JSON.stringify(managerResult.plan),JSON.stringify(managerLedgerSchema.parse({...priorLedger,completed,artifacts}))]);
          if(explicitImage){
            for(const task of managerResult.plan.tasks.filter(item=>item.action==='generate_image'&&item.dependsOn.every(id=>completed.includes(id)))){
              await client.query('SAVEPOINT manager_image_queue');
              try{
                const editRequested=/\b(?:edit|replace|change|revise)\b.{0,80}\b(?:image|illustration|picture)\b/i.test(managerRequest.request);
                let sourceAssetId:string|undefined;
                if(editRequested&&task.targetId){
                  const payload=(await client.query('SELECT r.payload FROM aggregates a JOIN revisions r ON r.church_id=a.church_id AND r.id=a.head_revision_id WHERE a.church_id=$1 AND a.id=$2',[run.church_id,task.targetId])).rows[0]?.payload as {image?:{assetId?:string}}|undefined;
                  sourceAssetId=payload?.image?.assetId;
                  demand(sourceAssetId,422,'image_source_required','Attach an image to the selected study before requesting an edit');
                }
                await executeManagerImage(client,member,run.church_id,run.id,managerResult.plan,task.id,{prompt:managerRequest.request,...(sourceAssetId?{sourceAssetId,rightsConfirmed:true as const}:{})},`${currentJob.id}:${task.id}`);
                await client.query('RELEASE SAVEPOINT manager_image_queue');
              }catch{
                await client.query('ROLLBACK TO SAVEPOINT manager_image_queue');
                await client.query('RELEASE SAVEPOINT manager_image_queue');
                const current=(await client.query('SELECT manager_ledger FROM study_workflows WHERE church_id=$1 AND id=$2',[run.church_id,run.id])).rows[0];
                const ledger=managerLedgerSchema.parse(current.manager_ledger);
                await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[run.church_id,run.id,JSON.stringify(managerLedgerSchema.parse({...ledger,failed:[...(ledger.failed??[]),{taskId:task.id,code:'image_queue_unavailable'}]}))]);
              }
            }
          }
          if(explicitMove){
            for(let pass=0;pass<managerResult.plan.tasks.length;pass++){
              let progressed=false;
              for(const task of managerResult.plan.tasks.filter(item=>item.action==='move_study'&&item.targetId)){
                const current=(await client.query('SELECT manager_ledger FROM study_workflows WHERE church_id=$1 AND id=$2',[run.church_id,run.id])).rows[0];
                const ledger=managerLedgerSchema.parse(current.manager_ledger);
                if(ledger.completed.includes(task.id)||ledger.failed?.some(item=>item.taskId===task.id)||!task.dependsOn.every(id=>ledger.completed.includes(id)))continue;
                await client.query('SAVEPOINT manager_move');
                try{
                  const slot=(await client.query('SELECT s.* FROM aggregates a JOIN slots s ON s.church_id=a.church_id AND s.id=a.slot_id WHERE a.church_id=$1 AND a.id=$2',[run.church_id,task.targetId])).rows[0];
                  demand(slot,404,'manager_study_unavailable','Selected study is unavailable');
                  await executeManagerMove(client,member,run.church_id,run.id,managerResult.plan,task.id,slotEtag(slot),`${currentJob.id}:${task.id}`);
                  const head=(await client.query('SELECT head_revision_id FROM aggregates WHERE church_id=$1 AND id=$2',[run.church_id,task.targetId])).rows[0];
                  const live=(await client.query('SELECT mapping FROM study_workflows WHERE church_id=$1 AND id=$2',[run.church_id,run.id])).rows[0];
                  await client.query('UPDATE study_workflows SET mapping=$3::jsonb WHERE church_id=$1 AND id=$2',[run.church_id,run.id,JSON.stringify((live.mapping as WorkflowSummary['mapping']).map(item=>item.contentId===task.targetId?{...item,date:task.date!,revisionId:head.head_revision_id}:item))]);
                  await client.query('RELEASE SAVEPOINT manager_move');progressed=true;
                }catch{
                  await client.query('ROLLBACK TO SAVEPOINT manager_move');await client.query('RELEASE SAVEPOINT manager_move');
                  const failed=managerLedgerSchema.parse((await client.query('SELECT manager_ledger FROM study_workflows WHERE church_id=$1 AND id=$2',[run.church_id,run.id])).rows[0].manager_ledger);
                  await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[run.church_id,run.id,JSON.stringify(managerLedgerSchema.parse({...failed,failed:[...(failed.failed??[]),{taskId:task.id,code:'move_conflict'}]}))]);progressed=true;
                }
              }
              if(!progressed)break;
            }
          }
          if(explicitActivity){
            for(const task of managerResult.plan.tasks.filter(item=>item.action==='create_activity'&&item.targetId)){
              const current=managerLedgerSchema.parse((await client.query('SELECT manager_ledger FROM study_workflows WHERE church_id=$1 AND id=$2',[run.church_id,run.id])).rows[0].manager_ledger);
              if(current.completed.includes(task.id)||current.failed?.some(item=>item.taskId===task.id)||!task.dependsOn.every(id=>current.completed.includes(id)))continue;
              await client.query('SAVEPOINT manager_activity');
              try{
                const head=(await client.query('SELECT a.head_revision_id,r.payload FROM aggregates a JOIN revisions r ON r.church_id=a.church_id AND r.id=a.head_revision_id WHERE a.church_id=$1 AND a.id=$2',[run.church_id,task.targetId])).rows[0];
                demand(head,404,'manager_study_unavailable','Selected study is unavailable');
                const result=await executeManagerRevision(client,member,run.church_id,run.id,managerResult.plan,task.id,head.head_revision_id,activityPayload(head.payload as Record<string,unknown>,managerRequest.request),`${currentJob.id}:${task.id}`);
                const live=(await client.query('SELECT mapping FROM study_workflows WHERE church_id=$1 AND id=$2',[run.church_id,run.id])).rows[0];
                await client.query('UPDATE study_workflows SET mapping=$3::jsonb WHERE church_id=$1 AND id=$2',[run.church_id,run.id,JSON.stringify((live.mapping as WorkflowSummary['mapping']).map(item=>item.contentId===task.targetId?{...item,revisionId:result.revisionId}:item))]);
                await client.query('RELEASE SAVEPOINT manager_activity');
              }catch{
                await client.query('ROLLBACK TO SAVEPOINT manager_activity');await client.query('RELEASE SAVEPOINT manager_activity');
                const failed=managerLedgerSchema.parse((await client.query('SELECT manager_ledger FROM study_workflows WHERE church_id=$1 AND id=$2',[run.church_id,run.id])).rows[0].manager_ledger);
                await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[run.church_id,run.id,JSON.stringify(managerLedgerSchema.parse({...failed,failed:[...(failed.failed??[]),{taskId:task.id,code:'activity_failed'}]}))]);
              }
            }
          }
          return;
        }
        await settleJob(client,currentJob,charged,'completed',null,result);
        if(currentJob.kind==='plan'){
          result=result as WorkflowModelResult;
          if((currentJob.prepared as WorkflowModelRequest).input.clarificationOnly){
            await client.query("UPDATE study_workflows SET state='direction_review',version=version+1,messages=messages||$3::jsonb,error=NULL,updated_at=now() WHERE church_id=$1 AND id=$2",[run.church_id,run.id,JSON.stringify([{role:'assistant',text:result.reply}])]);return;
          }

          if((currentJob.prepared as WorkflowModelRequest).input.conversationOnly){
            const ledger=managerLedgerSchema.parse(run.manager_ledger);
            const synthesis=run.manager_plan?synthesizeManagerLedger(run.manager_plan,ledger):undefined;
            const managerPending=!!synthesis?.pending.length;
            const imageQueued=run.manager_plan?.tasks.some(task=>task.action==='generate_image'&&ledger.artifacts?.some(item=>item.taskId===task.id)&&!ledger.completed.includes(task.id));
            const imageReady=run.manager_plan?.tasks.some(task=>task.action==='generate_image'&&ledger.completed.includes(task.id));
            const moves=run.manager_plan?.tasks.filter(task=>task.action==='move_study'&&ledger.completed.includes(task.id))??[];
            const moveFailures=run.manager_plan?.tasks.filter(task=>task.action==='move_study'&&ledger.failed?.some(item=>item.taskId===task.id))??[];
            const activities=run.manager_plan?.tasks.filter(task=>task.action==='create_activity'&&ledger.completed.includes(task.id))??[];
            const activityFailures=run.manager_plan?.tasks.filter(task=>task.action==='create_activity'&&ledger.failed?.some(item=>item.taskId===task.id))??[];
            const reply=moves.length?`Moved ${moves.length} saved stud${moves.length===1?'y':'ies'} to ${moves.map(task=>task.date).join(', ')}. Each move created a new draft revision and renewed approval.${moveFailures.length?` ${moveFailures.length} move${moveFailures.length===1?' needs':'s need'} attention.`:''}`:activities.length?`Added a verified passage-based activity to ${activities.length} saved stud${activities.length===1?'y':'ies'}. Each change created a new draft revision and renewed approval.${activityFailures.length?` ${activityFailures.length} activity task${activityFailures.length===1?' needs':'s need'} attention.`:''}`:imageReady?'The image candidate is ready for review. Add alt text to attach it to the draft.':imageQueued?'The image candidate is queued. Review it before attaching it to a draft.':result.reply??'The saved studies remain unchanged. Open a study to review or edit it.';
            let graph=updateTask(run.orchestration??[],'plan','completed',result.responseId);
            const visual=run.manager_plan?.tasks.find(task=>task.action==='generate_image');
            if(visual){
              const assetId=ledger.completed.includes(visual.id)?ledger.artifacts?.filter(item=>item.taskId===visual.id).at(-1)?.artifactId:null;
              graph=assetId?updateTask(graph,'visual','completed',assetId):ledger.failed?.some(item=>item.taskId===visual.id)?updateTask(graph,'visual','failed',undefined,'image_task_failed'):imageQueued?updateTask(graph,'visual','running'):graph;
            }
            await saveGraph(client,run.church_id,run.id,graph);
            const hasProblems=!!synthesis&&(synthesis.failed.length>0||synthesis.canceled.length>0);
            await client.query("UPDATE study_workflows SET state=$4,version=version+1,messages=messages||$3::jsonb,manager_ledger=$5::jsonb,error=NULL,updated_at=now() WHERE church_id=$1 AND id=$2",[run.church_id,run.id,JSON.stringify([{role:'assistant',text:reply}]),managerPending||hasProblems||graph.some(task=>task.errorCode==='capability_unavailable'||task.id==='publish')?'partially_completed':'drafts_saved',JSON.stringify(managerLedgerSchema.parse({...ledger,...(synthesis?{synthesis}: {})}))]);return;
          }

          let plan=result.value as WorkflowPlan;
          if(run.selected_content_id){
            const selectedDate=(await client.query('SELECT s.local_date::text AS date FROM aggregates a JOIN slots s ON s.church_id=a.church_id AND s.id=a.slot_id WHERE a.church_id=$1 AND a.id=$2',[run.church_id,run.selected_content_id])).rows[0]?.date as string|undefined;
            demand(selectedDate,404,'selected_study_unavailable','The selected scheduled study is unavailable');
            const sunday=new Date(selectedDate+'T12:00:00Z');sunday.setUTCDate(sunday.getUTCDate()-sunday.getUTCDay());
            plan={...plan,weekStart:sunday.toISOString().slice(0,10),days:[{...plan.days[0]!,date:selectedDate}]};
          }
          const requestedDate=explicitStudyDate((currentJob.prepared as WorkflowModelRequest).input.originalRequest??(currentJob.prepared as WorkflowModelRequest).input.task,DateTime.fromISO(String(run.reference_sunday),{zone:run.time_zone}).year);
          if(requestedDate&&(!run.selected_content_id||requestedDate!==(await client.query('SELECT s.local_date::text AS date FROM aggregates a JOIN slots s ON s.church_id=a.church_id AND s.id=a.slot_id WHERE a.church_id=$1 AND a.id=$2',[run.church_id,run.selected_content_id])).rows[0]?.date)){
            const request=(currentJob.prepared as WorkflowModelRequest).input.originalRequest??(currentJob.prepared as WorkflowModelRequest).input.task;
            plan=anchorStudyPlan(plan,requestedDate,request);
          }
          if(run.sequential&&run.intent_confirmed&&run.plan&&plan.days.length===run.plan.days.length)plan={...plan,days:plan.days.map((day,index)=>index===run.mapping.length?day:run.plan!.days[index]!)};
          assertGuidedPlan(run,plan);const version=run.version+1;
          const planArtifactId=randomUUID();
          await client.query('INSERT INTO study_workflow_plans(church_id,id,run_id,actor_id,version,payload,sha256) VALUES($1,$2,$3,$4,$5,$6,$7)',[run.church_id,planArtifactId,run.id,run.actor_id,version,JSON.stringify(plan),hash(canonical(plan))]);
          if(run.manager_plan){
            const ledger=managerLedgerSchema.parse(run.manager_ledger);
            const completed=new Set(ledger.completed);
            const artifacts=[...(ledger.artifacts??[])];
            for(const task of run.manager_plan.tasks){
              if(task.action!=='plan_series'||!task.dependsOn.every(id=>completed.has(id)))continue;
              completed.add(task.id);artifacts.push({taskId:task.id,artifactId:planArtifactId});
            }
            await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[run.church_id,run.id,JSON.stringify(managerLedgerSchema.parse({...ledger,completed:[...completed],artifacts}))]);
          }
          await saveGraph(client,run.church_id,run.id,updateTask(plannedGraph(run.orchestration??[],plan.days.map(day=>day.date)),'plan','completed',planArtifactId));
          await client.query("UPDATE study_workflows SET state='direction_review',version=$3,plan=$4,messages=messages||$5::jsonb,error=NULL,updated_at=now() WHERE church_id=$1 AND id=$2",[run.church_id,run.id,version,JSON.stringify(plan),JSON.stringify([{role:'assistant',text:(result.reply?result.reply+'\n\n':'')+(run.sequential&&!run.intent_confirmed?`My understanding: ${plan.days.length} studies in the week beginning ${plan.weekStart}, about ${plan.theme}, for ${plan.direction.audience}. ${plan.progression} Please confirm this intention or tell me what to adjust. No study has been created.`:run.sequential?`Day ${run.mapping.length+1} proposal: ${plan.days[run.mapping.length]!.title}. ${plan.days[run.mapping.length]!.objective} Tell me what to adjust, or review and confirm this day before I create it.`:`Plan ready: ${plan.days.length} days. ${plan.progression}`)}])]);
        }
      });
    }catch(error){
      await actorTransaction(database,currentJob.church_id,currentJob.actor_id,async client=>{
        const run=(await client.query('SELECT * FROM study_workflows WHERE church_id=$1 AND id=$2 FOR UPDATE',[currentJob.church_id,currentJob.run_id])).rows[0] as WorkflowRow|undefined;
        await settleJob(client,currentJob,charged,'failed','Access, source or profile changed during generation; output was discarded.',null);
        if(run){await releasePending(client,run);if(run.state!=='erased')await client.query("UPDATE study_workflows SET state='paused_conflict',error=$3 WHERE church_id=$1 AND id=$2",[run.church_id,run.id,error instanceof Error&&'statusCode' in error?error.message:'Workflow changed during generation. Review before continuing.']);}
      });
    }
  }
  return {steps};
}
