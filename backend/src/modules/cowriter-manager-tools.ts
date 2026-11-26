import type { PoolClient } from 'pg';
import type { Database } from '../infrastructure/database.js';
import { demand } from '../api/errors.js';
import { requireCapability, type Membership } from '../infrastructure/database.js';
import { aggregateDto, audit, loadAggregate } from './editorial.js';
import { previewCowriterAction } from '../api/cowriter-actions.js';
import { moveStudy } from './study-lifecycle.js';
import { canonical, hash } from './revisions.js';
import { saveRevision } from './save-revision.js';
import { resolveKjv } from '../integrations/kjv.js';
import { queueStudyImage, type StudyImageQueueInput } from './study-image-queue.js';
import { requestStudyReview } from './study-review-request.js';
import { publishApprovedStudy } from './study-publish.js';
import { orchestrationGraph, readyToRun, saveGraph, updateTask } from './cowriter-orchestration.js';
import { managerLedgerSchema } from './cowriter-manager-plan.js';
import type { ProposedManagerPlan } from './cowriter-manager-plan.js';

export async function executeManagerRead(client:PoolClient,member:Membership,churchId:string,plan:ProposedManagerPlan,taskId:string){
  requireCapability(member,'workspace:read');
  const task=plan.tasks.find(item=>item.id===taskId);
  demand(task,422,'manager_task_missing','The proposed manager task is unavailable');
  if(task.action==='read_source'){
    requireCapability(member,'ai:use');
    demand(task.targetId,422,'source_required','Choose a reviewed source');
    const row=(await client.query('SELECT s.id,s.run_id,s.text,s.sha256,s.allowed_references FROM study_workflow_sources s JOIN study_workflows w ON w.church_id=s.church_id AND w.id=s.run_id WHERE s.church_id=$1 AND s.id=$2 AND w.source_id=s.id AND w.state<>\'erased\' AND w.expires_at>now()',[churchId,task.targetId])).rows[0];
    demand(row,404,'source_unavailable','Reviewed source unavailable');
    return {action:task.action,artifactId:row.id,runId:row.run_id,sha256:row.sha256,text:row.text,allowedReferences:row.allowed_references};
  }
  if(task.action==='read_study'){
    demand(task.targetId,422,'study_required','Choose a study');
    const aggregate=await loadAggregate(client,churchId,task.targetId,'content');
    const study=await aggregateDto(client,aggregate);
    return {action:task.action,artifactId:study.headRevisionId,study};
  }
  if(task.action==='search_approved_studies'){
    requireCapability(member,'ai:use');
    demand(task.targetId,422,'source_required','Choose a reviewed source for approved-study research');
    const source=(await client.query('SELECT allowed_references FROM study_workflow_sources WHERE church_id=$1 AND id=$2',[churchId,task.targetId])).rows[0];
    demand(source,404,'source_unavailable','Reviewed source unavailable');
    const references=(source.allowed_references as unknown[]).filter((item):item is string=>typeof item==='string').slice(0,20);
    const rows=references.length?(await client.query("SELECT a.id,r.id AS revision_id,a.status,r.payload->>'title' AS title,r.payload->'references' AS references,left(r.payload->>'body',1000) AS excerpt FROM aggregates a JOIN revisions r ON r.church_id=a.church_id AND r.id=a.head_revision_id WHERE a.church_id=$1 AND a.kind='content' AND a.status IN ('approved','published') AND jsonb_exists_any(r.payload->'references',$2::text[]) ORDER BY r.created_at DESC,a.id LIMIT 20",[churchId,references])).rows:[];
    const studies=rows.map(row=>({id:row.id,revisionId:row.revision_id,status:row.status,title:row.title,references:row.references,excerpt:row.excerpt}));
    return {action:task.action,artifactId:hash(canonical({sourceId:task.targetId,references,studies})),sourceId:task.targetId,references,studies,humanReviewRequired:true};
  }
  if(task.action==='check_readiness'){
    demand(task.targetId,422,'study_required','Choose a study');
    const aggregate=await loadAggregate(client,churchId,task.targetId,'content');
    const study=await aggregateDto(client,aggregate);
    const payload=study.head?.payload as Record<string,unknown>|undefined;
    const required=['title','body','reflection','discussionQuestion','application'];
    const missingFields=required.filter(field=>typeof payload?.[field]!=='string'||!String(payload[field]).trim());
    if(!Array.isArray(payload?.references)||payload.references.length===0)missingFields.push('references');
    const pending=(await client.query("SELECT id FROM study_review_requests WHERE church_id=$1 AND content_id=$2 AND revision_id=$3 AND status='pending' ORDER BY created_at DESC LIMIT 1",[churchId,study.id,study.headRevisionId])).rows[0];
    return {action:task.action,artifactId:study.headRevisionId,contentId:study.id,revisionId:study.headRevisionId,status:study.status,missingFields,approvalId:study.approvalId,pendingReviewId:pending?.id??null};
  }
  if(task.action==='read_calendar'){
    const rows=(await client.query("SELECT id,local_date::text AS date,local_time,time_zone FROM slots WHERE church_id=$1 AND local_date>=current_date AND deleted_at IS NULL AND withdrawn_at IS NULL ORDER BY local_date,id LIMIT 100",[churchId])).rows;
    return {action:task.action,artifactId:hash(canonical(rows)),slots:rows};
  }
  demand(false,422,'manager_tool_unavailable','This manager read action is not available');
}

export async function executeManagerMove(client:PoolClient,member:Membership,churchId:string,runId:string,plan:ProposedManagerPlan,taskId:string,slotEtag:string,idempotencyKey:string){
  requireCapability(member,'workspace:read');
  requireCapability(member,'series:manage');
  demand(idempotencyKey.length>=8&&idempotencyKey.length<=200,422,'idempotency_key_required','Supply a bounded idempotency key');
  const run=(await client.query("SELECT manager_plan,manager_ledger,actor_id FROM study_workflows WHERE church_id=$1 AND id=$2 AND state<>'erased' AND expires_at>now() FOR UPDATE",[churchId,runId])).rows[0];
  demand(run&&run.actor_id===member.userId&&canonical(run.manager_plan)===canonical(plan),404,'manager_plan_unavailable','Current manager plan unavailable');
  const task=plan.tasks.find(item=>item.id===taskId);
  demand(task?.action==='move_study'&&task.targetId&&task.date,422,'manager_move_invalid','Choose a study and date from the current plan');
  const ledger=managerLedgerSchema.parse(run.manager_ledger);
  demand(task.dependsOn.every(id=>ledger.completed.includes(id)),409,'manager_dependencies_pending','Complete the required manager checks before moving this study');
  const requestHash=hash(canonical({taskId,contentId:task.targetId,date:task.date,slotEtag}));
  const previous=(await client.query('SELECT request_hash,result FROM cowriter_manager_commands WHERE church_id=$1 AND run_id=$2 AND task_id=$3 AND idempotency_key=$4',[churchId,runId,taskId,idempotencyKey])).rows[0];
  if(previous){demand(previous.request_hash===requestHash,409,'idempotency_conflict','This command key was used with a different request');return previous.result as {slotId:string;date:string;etag:string;revisionIds:string[]};}
  const aggregate=await loadAggregate(client,churchId,task.targetId,'content');
  await previewCowriterAction(client,member,churchId,{kind:'move',slotId:aggregate.slot_id,slotEtag,destinationDate:task.date});
  const slot=(await client.query('SELECT local_time,time_zone FROM slots WHERE church_id=$1 AND id=$2',[churchId,aggregate.slot_id])).rows[0];
  const moved=await moveStudy(client,member,churchId,aggregate.slot_id,slotEtag,{localDate:task.date,localTime:slot.local_time,timeZone:slot.time_zone});
  const result={slotId:moved.slot.id,date:moved.slot.localDate,etag:moved.slot.etag,revisionIds:[moved.plan.headRevisionId,...moved.content.map(item=>item.headRevisionId)]};
  demand(result.date===task.date&&result.revisionIds.every(Boolean),500,'manager_result_unverified','Move result could not be verified');
  await client.query('INSERT INTO cowriter_manager_commands(church_id,run_id,actor_id,task_id,idempotency_key,request_hash,result) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)',[churchId,runId,member.userId,taskId,idempotencyKey,requestHash,JSON.stringify(result)]);
  if(!ledger.completed.includes(taskId))await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[churchId,runId,JSON.stringify(managerLedgerSchema.parse({...ledger,completed:[...ledger.completed,taskId],artifacts:[...(ledger.artifacts??[]),{taskId,artifactId:result.revisionIds[0]!}]}))]);
  return result;
}

export async function executeManagerRevision(client:PoolClient,member:Membership,churchId:string,runId:string,plan:ProposedManagerPlan,taskId:string,baseRevisionId:string,payload:unknown,idempotencyKey:string){
  requireCapability(member,'workspace:read');requireCapability(member,'content:edit');
  demand(idempotencyKey.length>=8&&idempotencyKey.length<=200,422,'idempotency_key_required','Supply a bounded idempotency key');
  const run=(await client.query("SELECT manager_plan,manager_ledger,actor_id FROM study_workflows WHERE church_id=$1 AND id=$2 AND state<>'erased' AND expires_at>now() FOR UPDATE",[churchId,runId])).rows[0];
  demand(run&&run.actor_id===member.userId&&canonical(run.manager_plan)===canonical(plan),404,'manager_plan_unavailable','Current manager plan unavailable');
  const task=plan.tasks.find(item=>item.id===taskId);
  demand(task?.targetId&&['revise_study','create_activity','attach_image'].includes(task.action),422,'manager_revision_invalid','Choose a supported study revision task');
  const ledger=managerLedgerSchema.parse(run.manager_ledger);
  demand(task.dependsOn.every(id=>ledger.completed.includes(id)),409,'manager_dependencies_pending','Complete the required manager checks before editing this study');
  if(task.action==='create_activity')demand(!!payload&&typeof payload==='object'&&('quiz' in payload||'matching' in payload),422,'activity_required','Include a review activity');
  if(task.action==='attach_image'){
    const image=payload&&typeof payload==='object'&&'image' in payload?payload.image as {assetId?:string}|undefined:undefined;
    const generated=plan.tasks.find(item=>item.action==='generate_image'&&item.targetId===task.targetId&&task.dependsOn.includes(item.id));
    demand(generated&&ledger.completed.includes(generated.id)&&ledger.artifacts?.some(item=>item.taskId===generated.id&&item.artifactId===image?.assetId),409,'image_candidate_unverified','Choose the generated image candidate for this study');
  }
  const requestHash=hash(canonical({taskId,contentId:task.targetId,baseRevisionId,payload}));
  const previous=(await client.query('SELECT request_hash,result FROM cowriter_manager_commands WHERE church_id=$1 AND run_id=$2 AND task_id=$3 AND idempotency_key=$4',[churchId,runId,taskId,idempotencyKey])).rows[0];
  if(previous){demand(previous.request_hash===requestHash,409,'idempotency_conflict','This command key was used with a different request');return previous.result as {contentId:string;revisionId:string;version:number};}
  const aggregate=await loadAggregate(client,churchId,task.targetId,'content',true);
  demand(aggregate.head_revision_id===baseRevisionId,409,'base_revision_changed','The study changed. Review the current revision.');
  const old=(await client.query('SELECT source_snapshot FROM revisions WHERE church_id=$1 AND id=$2',[churchId,baseRevisionId])).rows[0];
  const saved=await saveRevision(client,aggregate,member,{baseRevisionId,payload,sourceSnapshot:old?.source_snapshot??[]});
  if(task.action==='attach_image'){
    const image=(saved.head.payload as {image?:{assetId:string}}).image;
    demand(image?.assetId,422,'image_asset_required','Choose an image candidate for this study');
    await client.query("UPDATE study_image_assets SET status='attached' WHERE church_id=$1 AND id=$2 AND content_id=$3 AND status IN ('proposed','attached')",[churchId,image.assetId,saved.id]);
    await audit(client,churchId,member.userId,'study_image.attached',image.assetId,{contentId:saved.id,revisionId:saved.headRevisionId});
  }
  const result={contentId:saved.id,revisionId:saved.headRevisionId,version:saved.version};
  demand(result.revisionId!==baseRevisionId,500,'manager_result_unverified','Revision result could not be verified');
  await client.query('INSERT INTO cowriter_manager_commands(church_id,run_id,actor_id,task_id,idempotency_key,request_hash,result) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)',[churchId,runId,member.userId,taskId,idempotencyKey,requestHash,JSON.stringify(result)]);
  if(!ledger.completed.includes(taskId))await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[churchId,runId,JSON.stringify(managerLedgerSchema.parse({...ledger,completed:[...ledger.completed,taskId],artifacts:[...(ledger.artifacts??[]),{taskId,artifactId:result.revisionId}]}))]);
  return result;
}

export async function executeManagerScriptureCheck(client:PoolClient,member:Membership,churchId:string,runId:string,plan:ProposedManagerPlan,taskId:string){
  requireCapability(member,'workspace:read');requireCapability(member,'ai:use');
  demand(plan.tasks.some(item=>item.id===taskId&&item.action==='verify_scripture'),422,'manager_task_missing','Scripture check is not in the current plan');
  const source=(await client.query("SELECT s.id,s.allowed_references FROM study_workflows w JOIN study_workflow_sources s ON s.church_id=w.church_id AND s.id=w.source_id WHERE w.church_id=$1 AND w.id=$2 AND w.actor_id=$3 AND w.state<>'erased' AND w.expires_at>now()",[churchId,runId,member.userId])).rows[0];
  demand(source,404,'source_unavailable','Reviewed source unavailable');
  const references=source.allowed_references as string[];
  const readings=references.map(resolveKjv);
  demand(references.length>0&&readings.every(Boolean),422,'scripture_unverified','One or more source references cannot be verified against the local KJV text');
  const verified=readings.map(reading=>({reference:reading!.reference,digest:reading!.digest}));
  return {action:'verify_scripture' as const,artifactId:hash(canonical({sourceId:source.id,verified})),sourceId:source.id,verified};
}

export async function executeManagerTheologyReview(client:PoolClient,member:Membership,churchId:string,runId:string,plan:ProposedManagerPlan,taskId:string){
  requireCapability(member,'workspace:read');requireCapability(member,'ai:use');
  const task=plan.tasks.find(item=>item.id===taskId);
  demand(task?.action==='review_theology',422,'manager_task_missing','Theology review is not in the current plan');
  const run=(await client.query("SELECT actor_id,source_id,profile_hash,manager_ledger FROM study_workflows WHERE church_id=$1 AND id=$2 AND state<>'erased' AND expires_at>now()",[churchId,runId])).rows[0];
  demand(run&&run.actor_id===member.userId,404,'manager_plan_unavailable','Current manager plan unavailable');
  const ledger=managerLedgerSchema.parse(run.manager_ledger);
  demand(task.dependsOn.every(id=>ledger.completed.includes(id)),409,'manager_dependencies_pending','Complete source and Scripture evidence before theology review');
  const source=(await client.query('SELECT allowed_references FROM study_workflow_sources WHERE church_id=$1 AND id=$2',[churchId,run.source_id])).rows[0];
  demand(source,404,'source_unavailable','Reviewed source unavailable');
  const references=(source.allowed_references as unknown[]).filter((item):item is string=>typeof item==='string').slice(0,20);
  const approvedRevisionIds=references.length?(await client.query("SELECT r.id FROM aggregates a JOIN revisions r ON r.church_id=a.church_id AND r.id=a.head_revision_id WHERE a.church_id=$1 AND a.kind='content' AND a.status IN ('approved','published') AND jsonb_exists_any(r.payload->'references',$2::text[]) ORDER BY r.created_at DESC,r.id LIMIT 20",[churchId,references])).rows.map(row=>row.id as string):[];
  let selectedRevisionId:string|null=null;
  if(task.targetId)selectedRevisionId=(await client.query("SELECT head_revision_id FROM aggregates WHERE church_id=$1 AND id=$2 AND kind='content'",[churchId,task.targetId])).rows[0]?.head_revision_id??null;
  const evidence={sourceId:run.source_id,profileHash:run.profile_hash,references,approvedRevisionIds,selectedRevisionId,humanReviewRequired:true,flags:['pastoral_review_required','interpretive_claims_not_human_approved']};
  return {action:'review_theology' as const,artifactId:hash(canonical(evidence)),...evidence};
}

export async function executeManagerImage(client:PoolClient,member:Membership,churchId:string,runId:string,plan:ProposedManagerPlan,taskId:string,input:StudyImageQueueInput,idempotencyKey:string){
  requireCapability(member,'workspace:read');requireCapability(member,'content:edit');
  demand(idempotencyKey.length>=8&&idempotencyKey.length<=100,422,'idempotency_key_required','Supply a bounded idempotency key');
  const run=(await client.query("SELECT manager_plan,manager_ledger,actor_id FROM study_workflows WHERE church_id=$1 AND id=$2 AND state<>'erased' AND expires_at>now() FOR UPDATE",[churchId,runId])).rows[0];
  demand(run&&run.actor_id===member.userId&&canonical(run.manager_plan)===canonical(plan),404,'manager_plan_unavailable','Current manager plan unavailable');
  const task=plan.tasks.find(item=>item.id===taskId);
  demand(task?.action==='generate_image'&&task.targetId,422,'manager_image_invalid','Choose a selected study for the image');
  const ledger=managerLedgerSchema.parse(run.manager_ledger);
  demand(task.dependsOn.every(id=>ledger.completed.includes(id)),409,'manager_dependencies_pending','Complete the required manager checks before generating an image');
  const requestKey=`manager:${hash(canonical({runId,taskId,idempotencyKey}))}`;
  const queued=await queueStudyImage(client,member,churchId,task.targetId,input,requestKey);
  demand(typeof queued.id==='string',500,'manager_result_unverified','Image task was not saved');
  if(!ledger.artifacts?.some(item=>item.taskId===taskId))await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[churchId,runId,JSON.stringify(managerLedgerSchema.parse({...ledger,artifacts:[...(ledger.artifacts??[]),{taskId,artifactId:queued.id}]}))]);
  return {taskId:queued.id,contentId:task.targetId,state:queued.state};
}

export async function reconcileManagerImage(database:Database,churchId:string,actorId:string,imageTaskId:string,assetId:string,contentId:string){
  await database.transaction(churchId,actorId,async(client,member)=>{
    requireCapability(member,'workspace:read');
    const asset=(await client.query("SELECT 1 FROM study_image_tasks t JOIN study_image_assets a ON a.church_id=t.church_id AND a.id=t.asset_id AND a.content_id=t.content_id WHERE t.church_id=$1 AND t.id=$2 AND t.asset_id=$3 AND t.content_id=$4 AND t.state='completed' AND a.status IN ('proposed','attached')",[churchId,imageTaskId,assetId,contentId])).rowCount;
    demand(asset,404,'image_asset_unavailable','Image asset unavailable');
    const rows=(await client.query("SELECT id,manager_plan,manager_ledger,orchestration FROM study_workflows WHERE church_id=$1 AND actor_id=$2 AND state<>'erased' AND manager_ledger @> $3::jsonb FOR UPDATE",[churchId,actorId,JSON.stringify({artifacts:[{artifactId:imageTaskId}]})])).rows;
    for(const row of rows){
      const ledger=managerLedgerSchema.parse(row.manager_ledger);
      const matching=ledger.artifacts?.find(item=>item.artifactId===imageTaskId);
      const plan=row.manager_plan as ProposedManagerPlan|null;
      const task=plan?.tasks.find(item=>item.id===matching?.taskId);
      if(!matching||task?.action!=='generate_image'||task.targetId!==contentId||ledger.completed.includes(task.id))continue;
      const next=managerLedgerSchema.parse({...ledger,completed:[...ledger.completed,task.id],artifacts:[...(ledger.artifacts??[]),{taskId:task.id,artifactId:assetId}]});
      await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[churchId,row.id,JSON.stringify(next)]);
      const graph=orchestrationGraph.parse(row.orchestration??[]);
      if(graph.some(item=>item.id==='visual')&&readyToRun(graph,'visual'))await saveGraph(client,churchId,row.id,updateTask(graph,'visual','completed',assetId));
    }
  });
}

export async function reconcileManagerImageTerminal(database:Database,churchId:string,actorId:string,imageTaskId:string,contentId:string){
  await database.transaction(churchId,actorId,async(client,member)=>{
    requireCapability(member,'workspace:read');
    const image=(await client.query("SELECT state,error_code FROM study_image_tasks WHERE church_id=$1 AND id=$2 AND actor_id=$3 AND content_id=$4 AND state IN ('failed','canceled')",[churchId,imageTaskId,actorId,contentId])).rows[0] as {state:'failed'|'canceled';error_code:string|null}|undefined;
    demand(image,404,'image_task_unavailable','Terminal image task unavailable');
    const rows=(await client.query("SELECT id,manager_plan,manager_ledger,orchestration FROM study_workflows WHERE church_id=$1 AND actor_id=$2 AND state<>'erased' AND manager_ledger @> $3::jsonb FOR UPDATE",[churchId,actorId,JSON.stringify({artifacts:[{artifactId:imageTaskId}]})])).rows;
    for(const row of rows){
      const ledger=managerLedgerSchema.parse(row.manager_ledger);
      const matching=ledger.artifacts?.find(item=>item.artifactId===imageTaskId);
      const task=(row.manager_plan as ProposedManagerPlan|null)?.tasks.find(item=>item.id===matching?.taskId);
      if(!matching||task?.action!=='generate_image'||task.targetId!==contentId||ledger.completed.includes(task.id))continue;
      if(image.state==='canceled'){
        if(ledger.canceled?.includes(task.id))continue;
        await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[churchId,row.id,JSON.stringify(managerLedgerSchema.parse({...ledger,canceled:[...(ledger.canceled??[]),task.id]}))]);
        const graph=orchestrationGraph.parse(row.orchestration??[]);
        if(graph.some(item=>item.id==='visual'))await saveGraph(client,churchId,row.id,updateTask(graph,'visual','canceled',undefined,'image_canceled'));
      }else{
        if(ledger.failed?.some(item=>item.taskId===task.id))continue;
        const code=(image.error_code??'image_task_failed').toLowerCase().replace(/[^a-z0-9_]/g,'_').slice(0,80);
        await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[churchId,row.id,JSON.stringify(managerLedgerSchema.parse({...ledger,failed:[...(ledger.failed??[]),{taskId:task.id,code}]}))]);
        const graph=orchestrationGraph.parse(row.orchestration??[]);
        if(graph.some(item=>item.id==='visual'))await saveGraph(client,churchId,row.id,updateTask(graph,'visual','failed',undefined,code));
      }
    }
  });
}

export async function recoverManagerImageArtifacts(database:Database):Promise<number>{
  const candidates=(await database.pool.query('SELECT * FROM study_manager_image_recovery_candidates()')).rows as {church_id:string;actor_id:string;task_id:string;asset_id:string|null;content_id:string;state:'completed'|'failed'|'canceled'}[];
  let recovered=0;
  for(const candidate of candidates){
    try{
      if(candidate.state==='completed'&&candidate.asset_id)await reconcileManagerImage(database,candidate.church_id,candidate.actor_id,candidate.task_id,candidate.asset_id,candidate.content_id);
      else await reconcileManagerImageTerminal(database,candidate.church_id,candidate.actor_id,candidate.task_id,candidate.content_id);
      recovered++;
    }
    catch{console.error('Manager image recovery deferred');}
  }
  return recovered;
}

export async function executeManagerReviewRequest(client:PoolClient,member:Membership,churchId:string,runId:string,plan:ProposedManagerPlan,taskId:string,revisionId:string,approverId:string,note:string,idempotencyKey:string){
  requireCapability(member,'workspace:read');requireCapability(member,'content:edit');
  demand(idempotencyKey.length>=8&&idempotencyKey.length<=200,422,'idempotency_key_required','Supply a bounded idempotency key');
  const run=(await client.query("SELECT manager_plan,manager_ledger,actor_id FROM study_workflows WHERE church_id=$1 AND id=$2 AND state<>'erased' AND expires_at>now() FOR UPDATE",[churchId,runId])).rows[0];
  demand(run&&run.actor_id===member.userId&&canonical(run.manager_plan)===canonical(plan),404,'manager_plan_unavailable','Current manager plan unavailable');
  const task=plan.tasks.find(item=>item.id===taskId);
  demand(task?.action==='request_review'&&task.targetId,422,'manager_review_invalid','Choose a current study review task');
  const ledger=managerLedgerSchema.parse(run.manager_ledger);
  demand(task.dependsOn.every(id=>ledger.completed.includes(id)),409,'manager_dependencies_pending','Complete the required checks before requesting review');
  demand(!plan.tasks.some(item=>item.action==='attach_image'&&!ledger.completed.includes(item.id)&&!ledger.canceled?.includes(item.id)),409,'image_confirmation_required','Review and confirm each generated image before requesting study approval');
  const requestHash=hash(canonical({taskId,contentId:task.targetId,revisionId,approverId,note}));
  const previous=(await client.query('SELECT request_hash,result FROM cowriter_manager_commands WHERE church_id=$1 AND run_id=$2 AND task_id=$3 AND idempotency_key=$4',[churchId,runId,taskId,idempotencyKey])).rows[0];
  if(previous){demand(previous.request_hash===requestHash,409,'idempotency_conflict','This command key was used with a different request');return previous.result as Awaited<ReturnType<typeof requestStudyReview>>;}
  const result=await requestStudyReview(client,member,churchId,task.targetId,revisionId,approverId,note);
  demand((await client.query('SELECT 1 FROM study_review_requests WHERE church_id=$1 AND id=$2 AND content_id=$3 AND revision_id=$4 AND status=\'pending\'',[churchId,result.id,result.contentId,result.revisionId])).rowCount,500,'manager_result_unverified','Review request was not saved');
  await client.query('INSERT INTO cowriter_manager_commands(church_id,run_id,actor_id,task_id,idempotency_key,request_hash,result) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)',[churchId,runId,member.userId,taskId,idempotencyKey,requestHash,JSON.stringify(result)]);
  if(!ledger.completed.includes(taskId))await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[churchId,runId,JSON.stringify(managerLedgerSchema.parse({...ledger,completed:[...ledger.completed,taskId],artifacts:[...(ledger.artifacts??[]),{taskId,artifactId:result.id}]}))]);
  return result;
}

export async function executeManagerPublish(client:PoolClient,member:Membership,churchId:string,runId:string,plan:ProposedManagerPlan,taskId:string,expectedEtag:string,revisionId:string,approvalId:string,confirmed:boolean,idempotencyKey:string){
  requireCapability(member,'workspace:read');requireCapability(member,'publication:schedule');
  demand(confirmed===true&&plan.intent==='publish',422,'publish_confirmation_required','Confirm publication of this exact approved revision');
  demand(idempotencyKey.length>=8&&idempotencyKey.length<=200,422,'idempotency_key_required','Supply a bounded idempotency key');
  const run=(await client.query("SELECT manager_plan,manager_ledger,actor_id FROM study_workflows WHERE church_id=$1 AND id=$2 AND state<>'erased' AND expires_at>now() FOR UPDATE",[churchId,runId])).rows[0];
  demand(run&&run.actor_id===member.userId&&canonical(run.manager_plan)===canonical(plan),404,'manager_plan_unavailable','Current manager plan unavailable');
  const task=plan.tasks.find(item=>item.id===taskId);
  demand(task?.action==='publish_study'&&task.targetId,422,'manager_publish_invalid','Choose a current publish task');
  const readiness=plan.tasks.find(item=>item.action==='check_readiness'&&item.targetId===task.targetId&&task.dependsOn.includes(item.id));
  const ledger=managerLedgerSchema.parse(run.manager_ledger);
  demand(readiness&&task.dependsOn.every(id=>ledger.completed.includes(id))&&ledger.artifacts?.some(item=>item.taskId===readiness.id&&item.artifactId===revisionId),409,'readiness_stale','Check readiness for the exact current revision before publishing');
  const requestHash=hash(canonical({taskId,contentId:task.targetId,expectedEtag,revisionId,approvalId,confirmed}));
  const previous=(await client.query('SELECT request_hash,result FROM cowriter_manager_commands WHERE church_id=$1 AND run_id=$2 AND task_id=$3 AND idempotency_key=$4',[churchId,runId,taskId,idempotencyKey])).rows[0];
  if(previous){demand(previous.request_hash===requestHash,409,'idempotency_conflict','This command key was used with a different request');return previous.result as Awaited<ReturnType<typeof publishApprovedStudy>>;}
  const result=await publishApprovedStudy(client,member,churchId,task.targetId,expectedEtag,revisionId,approvalId);
  await client.query('INSERT INTO cowriter_manager_commands(church_id,run_id,actor_id,task_id,idempotency_key,request_hash,result) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)',[churchId,runId,member.userId,taskId,idempotencyKey,requestHash,JSON.stringify(result)]);
  if(!ledger.completed.includes(taskId))await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2',[churchId,runId,JSON.stringify(managerLedgerSchema.parse({...ledger,completed:[...ledger.completed,taskId],artifacts:[...(ledger.artifacts??[]),{taskId,artifactId:result.publicationId}]}))]);
  return result;
}

export type ManagerToolCommand=
  |{kind:'read';taskId:string}
  |{kind:'scripture';taskId:string}
  |{kind:'theology';taskId:string}
  |{kind:'move';taskId:string;slotEtag:string;idempotencyKey:string}
  |{kind:'revision';taskId:string;baseRevisionId:string;payload:unknown;idempotencyKey:string}
  |{kind:'image';taskId:string;input:StudyImageQueueInput;idempotencyKey:string}
  |{kind:'request_review';taskId:string;revisionId:string;approverId:string;note:string;idempotencyKey:string}
  |{kind:'publish';taskId:string;expectedEtag:string;revisionId:string;approvalId:string;confirmed:true;idempotencyKey:string};

export async function executeManagerTool(client:PoolClient,member:Membership,churchId:string,runId:string,plan:ProposedManagerPlan,command:ManagerToolCommand){
  const action=plan.tasks.find(task=>task.id===command.taskId)?.action;
  demand(action,422,'manager_task_missing','The requested manager task is unavailable');
  switch(command.kind){
    case 'read':demand(['read_source','read_study','search_approved_studies','read_calendar','check_readiness'].includes(action),422,'manager_tool_mismatch','This task is not a read action');return executeManagerRead(client,member,churchId,plan,command.taskId);
    case 'scripture':demand(action==='verify_scripture',422,'manager_tool_mismatch','This task is not a Scripture check');return executeManagerScriptureCheck(client,member,churchId,runId,plan,command.taskId);
    case 'theology':demand(action==='review_theology',422,'manager_tool_mismatch','This task is not a theology review');return executeManagerTheologyReview(client,member,churchId,runId,plan,command.taskId);
    case 'move':demand(action==='move_study',422,'manager_tool_mismatch','This task is not a study move');return executeManagerMove(client,member,churchId,runId,plan,command.taskId,command.slotEtag,command.idempotencyKey);
    case 'revision':demand(['revise_study','create_activity','attach_image'].includes(action),422,'manager_tool_mismatch','This task is not a study revision');return executeManagerRevision(client,member,churchId,runId,plan,command.taskId,command.baseRevisionId,command.payload,command.idempotencyKey);
    case 'image':demand(action==='generate_image',422,'manager_tool_mismatch','This task is not an image request');return executeManagerImage(client,member,churchId,runId,plan,command.taskId,command.input,command.idempotencyKey);
    case 'request_review':demand(action==='request_review',422,'manager_tool_mismatch','This task is not a review request');return executeManagerReviewRequest(client,member,churchId,runId,plan,command.taskId,command.revisionId,command.approverId,command.note,command.idempotencyKey);
    case 'publish':demand(action==='publish_study',422,'manager_tool_mismatch','This task is not a publication');return executeManagerPublish(client,member,churchId,runId,plan,command.taskId,command.expectedEtag,command.revisionId,command.approvalId,command.confirmed,command.idempotencyKey);
  }
}
