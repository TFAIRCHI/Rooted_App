import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { demand } from '../api/errors.js';
import type { Membership } from '../infrastructure/database.js';
import { studyImageStorageConfig } from '../integrations/study-image-storage.js';
import { studyImageQueueEnabled, validateImageRequest } from '../integrations/study-images.js';
import { audit, loadAggregate, requireEditor } from './editorial.js';
import { canonical, hash } from './revisions.js';

export interface StudyImageQueueInput {prompt:string;sourceAssetId?:string;rightsConfirmed?:true}
export const safeImageTask=(row:Record<string,unknown>)=>({id:row.id,contentId:row.content_id,kind:row.kind,state:row.state,assetId:row.asset_id,errorCode:row.error_code,attempts:row.attempts,createdAt:row.created_at,updatedAt:row.updated_at});

export async function queueStudyImage(client:PoolClient,member:Membership,churchId:string,contentId:string,body:StudyImageQueueInput,key:string){
  demand(key.length>=8&&key.length<=200,422,'idempotency_key_required','Supply a bounded idempotency key');
  studyImageQueueEnabled();studyImageStorageConfig();validateImageRequest({prompt:body.prompt,actorId:member.userId});
  const kind=body.sourceAssetId?'edit':'generate',requestHash=hash(canonical({kind,...body}));
  const aggregate=await loadAggregate(client,churchId,contentId,'content');await requireEditor(client,aggregate,member);
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`image-task:${churchId}`]);
  const prior=(await client.query('SELECT * FROM study_image_tasks WHERE church_id=$1 AND actor_id=$2 AND request_key=$3',[churchId,member.userId,key])).rows[0];
  if(prior){demand(prior.request_hash===requestHash,409,'idempotency_conflict','This request key was already used for another image task');return safeImageTask(prior);}
  const limit=Number(process.env.STUDY_IMAGE_MONTHLY_LIMIT??20);
  demand(Number.isInteger(limit)&&limit>=1&&limit<=1000,503,'image_limit_configuration','Configure a valid monthly image task limit');
  const used=Number((await client.query("SELECT count(*) FROM study_image_tasks WHERE church_id=$1 AND created_at>=date_trunc('month',now()) AND state<>'canceled'",[churchId])).rows[0].count);
  demand(used<limit,429,'image_monthly_limit','The church image task limit has been reached for this month');
  if(body.sourceAssetId){demand(body.rightsConfirmed,422,'image_rights_required','Confirm your right to edit this image');const source=(await client.query("SELECT 1 FROM study_image_assets WHERE church_id=$1 AND id=$2 AND content_id=$3 AND status IN ('proposed','attached')",[churchId,body.sourceAssetId,contentId])).rows[0];demand(source,404,'image_not_found','Source image not found for this study');}
  const id=randomUUID();const inserted=(await client.query('INSERT INTO study_image_tasks(church_id,id,content_id,actor_id,request_key,request_hash,kind,prompt,source_asset_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',[churchId,id,contentId,member.userId,key,requestHash,kind,body.prompt,body.sourceAssetId??null])).rows[0];
  await audit(client,churchId,member.userId,'study_image.queued',id,{contentId,kind});return safeImageTask(inserted);
}
