import type { PoolClient } from 'pg';
import { demand } from '../api/errors.js';
import { requireCapability, type Membership } from '../infrastructure/database.js';
import { aggregateDto, loadAggregate } from './editorial.js';
import { previewCowriterAction } from '../api/cowriter-actions.js';
import { moveStudy } from './study-lifecycle.js';
import { canonical, hash } from './revisions.js';
import { saveRevision } from './save-revision.js';
import { resolveKjv } from '../integrations/kjv.js';
import { queueStudyImage, type StudyImageQueueInput } from './study-image-queue.js';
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
  const run=(await client.query("SELECT manager_plan,actor_id FROM study_workflows WHERE church_id=$1 AND id=$2 AND state<>'erased' AND expires_at>now() FOR UPDATE",[churchId,runId])).rows[0];
  demand(run&&run.actor_id===member.userId&&canonical(run.manager_plan)===canonical(plan),404,'manager_plan_unavailable','Current manager plan unavailable');
  const task=plan.tasks.find(item=>item.id===taskId);
  demand(task?.action==='move_study'&&task.targetId&&task.date,422,'manager_move_invalid','Choose a study and date from the current plan');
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
  return result;
}

export async function executeManagerRevision(client:PoolClient,member:Membership,churchId:string,runId:string,plan:ProposedManagerPlan,taskId:string,baseRevisionId:string,payload:unknown,idempotencyKey:string){
  requireCapability(member,'workspace:read');requireCapability(member,'content:edit');
  demand(idempotencyKey.length>=8&&idempotencyKey.length<=200,422,'idempotency_key_required','Supply a bounded idempotency key');
  const run=(await client.query("SELECT manager_plan,actor_id FROM study_workflows WHERE church_id=$1 AND id=$2 AND state<>'erased' AND expires_at>now() FOR UPDATE",[churchId,runId])).rows[0];
  demand(run&&run.actor_id===member.userId&&canonical(run.manager_plan)===canonical(plan),404,'manager_plan_unavailable','Current manager plan unavailable');
  const task=plan.tasks.find(item=>item.id===taskId);
  demand(task?.targetId&&['revise_study','create_activity','attach_image'].includes(task.action),422,'manager_revision_invalid','Choose a supported study revision task');
  const requestHash=hash(canonical({taskId,contentId:task.targetId,baseRevisionId,payload}));
  const previous=(await client.query('SELECT request_hash,result FROM cowriter_manager_commands WHERE church_id=$1 AND run_id=$2 AND task_id=$3 AND idempotency_key=$4',[churchId,runId,taskId,idempotencyKey])).rows[0];
  if(previous){demand(previous.request_hash===requestHash,409,'idempotency_conflict','This command key was used with a different request');return previous.result as {contentId:string;revisionId:string;version:number};}
  const aggregate=await loadAggregate(client,churchId,task.targetId,'content',true);
  demand(aggregate.head_revision_id===baseRevisionId,409,'base_revision_changed','The study changed. Review the current revision.');
  const old=(await client.query('SELECT source_snapshot FROM revisions WHERE church_id=$1 AND id=$2',[churchId,baseRevisionId])).rows[0];
  const saved=await saveRevision(client,aggregate,member,{baseRevisionId,payload,sourceSnapshot:old?.source_snapshot??[]});
  const result={contentId:saved.id,revisionId:saved.headRevisionId,version:saved.version};
  demand(result.revisionId!==baseRevisionId,500,'manager_result_unverified','Revision result could not be verified');
  await client.query('INSERT INTO cowriter_manager_commands(church_id,run_id,actor_id,task_id,idempotency_key,request_hash,result) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb)',[churchId,runId,member.userId,taskId,idempotencyKey,requestHash,JSON.stringify(result)]);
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

export async function executeManagerImage(client:PoolClient,member:Membership,churchId:string,runId:string,plan:ProposedManagerPlan,taskId:string,input:StudyImageQueueInput,idempotencyKey:string){
  requireCapability(member,'workspace:read');requireCapability(member,'content:edit');
  demand(idempotencyKey.length>=8&&idempotencyKey.length<=100,422,'idempotency_key_required','Supply a bounded idempotency key');
  const run=(await client.query("SELECT manager_plan,actor_id FROM study_workflows WHERE church_id=$1 AND id=$2 AND state<>'erased' AND expires_at>now() FOR UPDATE",[churchId,runId])).rows[0];
  demand(run&&run.actor_id===member.userId&&canonical(run.manager_plan)===canonical(plan),404,'manager_plan_unavailable','Current manager plan unavailable');
  const task=plan.tasks.find(item=>item.id===taskId);
  demand(task?.action==='generate_image'&&task.targetId,422,'manager_image_invalid','Choose a selected study for the image');
  const requestKey=`manager:${hash(canonical({runId,taskId,idempotencyKey}))}`;
  const queued=await queueStudyImage(client,member,churchId,task.targetId,input,requestKey);
  demand(typeof queued.id==='string',500,'manager_result_unverified','Image task was not saved');
  return {taskId:queued.id,contentId:task.targetId,state:queued.state};
}
