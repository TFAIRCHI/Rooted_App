import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import type { Membership } from '../infrastructure/database.js';
import { demand } from '../api/errors.js';
import { audit, lockAggregate, matchVersion, notify, requireEditor, verifyCanonical } from './editorial.js';
import { videoPublicationIssue } from './study-video-segments.js';

export async function requestStudyReview(client:PoolClient,member:Membership,churchId:string,contentId:string,revisionId:string,approverId:string,note:string){
  demand(note.length<=10000&&approverId.length>=1&&approverId.length<=200,422,'review_request_invalid','Choose a reviewer and a bounded note');
  const aggregate=await lockAggregate(client,churchId,contentId,'content');
  await requireEditor(client,aggregate,member);
  demand(['draft','changes_requested'].includes(aggregate.status),409,'invalid_transition','Approvers can only be assigned while the study is a draft or has requested changes');
  demand(revisionId===aggregate.head_revision_id,409,'revision_changed','Choose an approver for the current revision');
  const revision=(await client.query('SELECT * FROM revisions WHERE church_id=$1 AND id=$2',[churchId,revisionId])).rows[0];
  verifyCanonical(revision,aggregate);
  demand(approverId!==member.userId,422,'self_approval_forbidden','Choose another contributor as approver');
  demand((await client.query("SELECT 1 FROM memberships WHERE church_id=$1 AND user_id=$2 AND active AND 'workspace:read'=ANY(capabilities) AND 'content:approve'=ANY(capabilities)",[churchId,approverId])).rowCount,422,'invalid_approver','Reviewer must be an active church team member with approval permission');
  await client.query("UPDATE study_review_requests SET status='withdrawn',resolved_at=now() WHERE church_id=$1 AND content_id=$2 AND status='pending'",[churchId,contentId]);
  const requestId=randomUUID();
  await client.query('INSERT INTO study_review_requests(church_id,id,content_id,revision_id,revision_hash,requested_by,approver_id,note) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',[churchId,requestId,contentId,revision.id,revision.hash,member.userId,approverId,note]);
  await notify(client,churchId,approverId,'review_requested',contentId);
  await audit(client,churchId,member.userId,'content.approver_assigned',contentId,{revisionId:revision.id,approverId});
  return {id:requestId,contentId,revisionId:revision.id,revisionHash:revision.hash,requestedBy:member.userId,approverId,status:'pending' as const,note};
}

export async function submitStudyForReview(client:PoolClient,member:Membership,churchId:string,contentId:string,expectedEtag:string|undefined,input:{revisionId:string;approverId?:string;note:string}){
  const aggregate=await lockAggregate(client,churchId,contentId,'content');
  matchVersion(aggregate,expectedEtag);
  await requireEditor(client,aggregate,member);
  demand(input.revisionId===aggregate.head_revision_id,409,'revision_changed','Submit the current revision');
  demand(['draft','changes_requested'].includes(aggregate.status),409,'invalid_transition','Only a draft can be submitted');
  const row=(await client.query('SELECT * FROM revisions WHERE church_id=$1 AND id=$2',[churchId,input.revisionId])).rows[0];
  verifyCanonical(row,aggregate);
  demand(['title','body','reflection','discussionQuestion','application'].every(field=>typeof row.payload[field]==='string'&&row.payload[field].trim()),
    422,'incomplete_draft','Complete all required fields before review');
  const issue=await videoPublicationIssue(client,churchId,contentId,row.payload);
  demand(!issue,422,'video_review_required',issue??'');
  const review=input.approverId?await requestStudyReview(client,member,churchId,contentId,input.revisionId,input.approverId,input.note):
    (await client.query("SELECT id FROM study_review_requests WHERE church_id=$1 AND content_id=$2 AND revision_id=$3 AND status='pending'",[churchId,contentId,input.revisionId])).rows[0];
  demand(review,422,'approver_required','Choose an approver before submitting this study for review');
  await client.query("UPDATE aggregates SET status='in_review',version=version+1 WHERE church_id=$1 AND id=$2",[churchId,contentId]);
  await audit(client,churchId,member.userId,'content.submitted',contentId);
  return {id:review.id as string,revisionId:input.revisionId};
}
