import type { PoolClient } from 'pg';
import { demand } from '../api/errors.js';
import type { Membership } from '../infrastructure/database.js';
import { aggregateDto, audit, cancelPending, loadAggregate, requireEditor, type AggregateRow } from './editorial.js';
import { contentPayloadSchema, insertRevision, planPayloadSchema } from './revisions.js';
import { resolveKjv } from '../integrations/kjv.js';

export async function saveRevision(client: PoolClient, aggregate: AggregateRow, member: Membership, input: {baseRevisionId:string;payload:unknown;planApprovalId?:string|null;calendar?:unknown;sourceSnapshot?:unknown[]}) {
  await requireEditor(client,aggregate,member);
  demand(aggregate.head_revision_id===input.baseRevisionId,409,'base_revision_changed','The base revision is no longer current');
  demand(aggregate.status!=='cancelled',409,'cancelled','Cancelled aggregate cannot be edited');
  const previous = await client.query('SELECT * FROM revisions WHERE church_id=$1 AND id=$2',[aggregate.church_id,aggregate.head_revision_id]);
  const old = previous.rows[0];
  const payload = (aggregate.kind==='plan'?planPayloadSchema:contentPayloadSchema).parse(input.payload);
  if(aggregate.kind==='content'&&'quiz' in payload&&payload.quiz){
    demand(payload.references.includes(payload.quiz.reference)&&!!resolveKjv(payload.quiz.reference),422,'quiz_reference_mismatch','The review quiz must use a valid passage listed in this study');
  }
  if(aggregate.kind==='content'&&'matching' in payload&&payload.matching){
    demand(payload.references.includes(payload.matching.reference)&&!!resolveKjv(payload.matching.reference),422,'matching_reference_mismatch','The matching activity must use a valid passage listed in this study');
  }
  if(aggregate.kind==='content'&&'image' in payload&&payload.image){
    const asset=await client.query("SELECT 1 FROM study_image_assets WHERE church_id=$1 AND id=$2 AND content_id=$3 AND status IN ('proposed','attached')",[aggregate.church_id,payload.image.assetId,aggregate.id]);
    demand(asset.rowCount,422,'image_asset_unavailable','Choose an image proposed for this study');
  }
  if(aggregate.kind==='content'&&'scriptureReading' in payload){
    const reading=payload.scriptureReading;
    if(reading){
      const verified=resolveKjv(reading.reference);
      demand(!!verified&&verified.digest===reading.digest&&verified.source===reading.source&&verified.reference===reading.reference&&JSON.stringify(verified.verses)===JSON.stringify(reading.verses)&&verified.verses.some(verse=>verse.number===reading.featuredVerse),422,'scripture_mismatch','The KJV reading must match the verified source and feature one complete verse');
    }
    const primary=payload.references.map(reference=>resolveKjv(reference)).find(Boolean);
    if(primary && (!reading || reading.reference!==primary.reference)) payload.scriptureReading={...primary,featuredVerse:primary.verses[0]!.number};
    if(!primary)delete payload.scriptureReading;
  }
  const approvalId = aggregate.kind==='content' ? input.planApprovalId ?? old.plan_approval_id : null;
  const calendar = input.calendar ?? old.calendar;
  const revisionId = await insertRevision(client,{churchId:aggregate.church_id,aggregateId:aggregate.id,kind:aggregate.kind,number:old.number+1,authorId:member.userId,payload,calendar,planApprovalId:approvalId,planHash:old.plan_hash,sourceSnapshot:input.sourceSnapshot});
  await cancelPending(client,aggregate);
  await client.query("UPDATE aggregates SET head_revision_id=$3,approval_id=NULL,status='draft',version=version+1 WHERE church_id=$1 AND id=$2",[aggregate.church_id,aggregate.id,revisionId]);
  await audit(client,aggregate.church_id,member.userId,`${aggregate.kind}.revision_created`,aggregate.id,{revisionId});
  return aggregateDto(client,await loadAggregate(client,aggregate.church_id,aggregate.id));
}
