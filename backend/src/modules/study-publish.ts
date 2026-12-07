import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import type { Membership } from '../infrastructure/database.js';
import { requireCapability } from '../infrastructure/database.js';
import { demand } from '../api/errors.js';
import { audit, aggregateDto, loadAggregate, lockAggregate, matchVersion, verifyCanonical } from './editorial.js';
import { publishOccurrence } from '../workers/publication.js';
import { videoPublicationIssue } from './study-video-segments.js';
import { resolveCivilTime } from '../integrations/time.js';

type ScheduleIntent = { revisionId: string; approvalId: string; localDate?: string; localTime?: string; timeZone?: string; offsetChoice?: number };

export async function scheduleApprovedStudy(client:PoolClient,member:Membership,churchId:string,contentId:string,expectedEtag:string|undefined,intent:ScheduleIntent,now=new Date()){
  requireCapability(member,'publication:schedule');
  const aggregate=await lockAggregate(client,churchId,contentId,'content');matchVersion(aggregate,expectedEtag);
  demand(aggregate.status==='approved'&&aggregate.head_revision_id===intent.revisionId&&aggregate.approval_id===intent.approvalId,
    409,'approval_required','Schedule the current approved content revision');
  const row=(await client.query('SELECT * FROM revisions WHERE church_id=$1 AND id=$2',[churchId,intent.revisionId])).rows[0];
  const issue=await videoPublicationIssue(client,churchId,contentId,row.payload);
  demand(!issue,422,'video_review_required',issue??'');
  const calendar=row.calendar as {localDate:string;localTime:string;timeZone:string};
  demand(intent.localDate===calendar.localDate&&intent.localTime===calendar.localTime&&intent.timeZone===calendar.timeZone,
    409,'calendar_changed','Schedule must match the approved calendar intent');
  const due=resolveCivilTime({localDate:calendar.localDate,localTime:calendar.localTime,zone:calendar.timeZone,offsetMinutes:intent.offsetChoice}).utc;
  demand(Date.parse(due)>now.getTime(),409,'future_schedule_required','Choose an explicit future schedule after updating and approving the calendar');
  const scheduleId=randomUUID();
  await client.query(`INSERT INTO schedules(church_id,id,content_id,revision_id,approval_id,local_date,local_time,time_zone,due_at,created_by,publication_mode)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'timed')`,
  [churchId,scheduleId,contentId,intent.revisionId,intent.approvalId,calendar.localDate,calendar.localTime,calendar.timeZone,due,member.userId]);
  await client.query("UPDATE aggregates SET status='scheduled',version=version+1 WHERE church_id=$1 AND id=$2",[churchId,contentId]);
  await audit(client,churchId,member.userId,'content.scheduled',contentId,{scheduleId,scheduledAt:due,deliveryAt:due,overrodeScheduledWindow:false});
  const updated=await aggregateDto(client,await loadAggregate(client,churchId,contentId,'content'));
  return {id:scheduleId,contentId,status:'pending' as const,dueAt:due,...calendar,etag:updated.etag};
}

export async function publishApprovedStudy(client:PoolClient,member:Membership,churchId:string,contentId:string,expectedEtag:string|undefined,revisionId:string,approvalId:string,now=new Date()){
  requireCapability(member,'publication:schedule');
  const aggregate=await lockAggregate(client,churchId,contentId,'content');matchVersion(aggregate,expectedEtag);
  if(aggregate.status==='published'&&aggregate.live_publication_id){
    demand(aggregate.head_revision_id===revisionId&&aggregate.approval_id===approvalId,409,'revision_changed','Only the approved current revision can be published');
    return {contentId,revisionId,approvalId,publicationId:aggregate.live_publication_id};
  }
  demand(['approved','scheduled'].includes(aggregate.status),409,'approval_required','Only approved content can be published');
  demand(aggregate.head_revision_id===revisionId&&aggregate.approval_id===approvalId,409,'revision_changed','Publish the current approved revision');
  const approval=(await client.query('SELECT a.hash AS approval_hash,r.* FROM approvals a JOIN revisions r ON r.church_id=a.church_id AND r.id=a.revision_id WHERE a.church_id=$1 AND a.id=$2 AND a.aggregate_id=$3 AND a.revision_id=$4',[churchId,approvalId,contentId,revisionId])).rows[0];
  demand(approval,409,'approval_required','A current human approval is required');
  verifyCanonical(approval,aggregate);
  demand(approval.hash===approval.approval_hash,409,'approval_hash_changed','The reviewed revision changed');
  const issue=await videoPublicationIssue(client,churchId,contentId,approval.payload);
  demand(!issue,422,'video_review_required',issue??'');
  let schedule=(await client.query("SELECT * FROM schedules WHERE church_id=$1 AND content_id=$2 AND revision_id=$3 AND approval_id=$4 AND status IN ('pending','needs_staff_review','blocked_approval') ORDER BY created_at DESC LIMIT 1 FOR UPDATE",[churchId,contentId,revisionId,approvalId])).rows[0];
  if(!schedule){
    const calendar=approval.calendar as {localDate:string;localTime:string;timeZone:string};
    const scheduleId=randomUUID();
    await client.query('INSERT INTO schedules(church_id,id,content_id,revision_id,approval_id,local_date,local_time,time_zone,due_at,created_by,publication_mode) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',[churchId,scheduleId,contentId,revisionId,approvalId,calendar.localDate,calendar.localTime,calendar.timeZone,now,member.userId,'manual_once']);
    schedule=(await client.query('SELECT * FROM schedules WHERE church_id=$1 AND id=$2 FOR UPDATE',[churchId,scheduleId])).rows[0];
  }
  await client.query("UPDATE schedules SET publication_mode='manual_once',due_at=$3,status='pending' WHERE church_id=$1 AND id=$2",[churchId,schedule.id,now]);
  await client.query("UPDATE aggregates SET status='scheduled',version=version+1 WHERE church_id=$1 AND id=$2",[churchId,contentId]);
  await audit(client,churchId,member.userId,'publication.manual_once_requested',contentId,{scheduleId:schedule.id,revisionId});
  await publishOccurrence(client,churchId,schedule.id,now);
  const published=await aggregateDto(client,await loadAggregate(client,churchId,contentId,'content'));
  demand(published.status==='published'&&published.livePublicationId,409,'delivery_worker_failed','The study was approved but could not be published');
  const record=(await client.query('SELECT id FROM publications WHERE church_id=$1 AND id=$2 AND content_id=$3 AND revision_id=$4 AND approval_id=$5',[churchId,published.livePublicationId,contentId,revisionId,approvalId])).rows[0];
  demand(record,500,'publication_unverified','The publication record could not be verified');
  return {contentId,revisionId,approvalId,publicationId:record.id as string};
}
