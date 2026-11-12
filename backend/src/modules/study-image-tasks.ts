import { randomUUID, createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import type { Database } from '../infrastructure/database.js';
import { AzureImageObjectStore, imageBlobKey, studyImageStorageConfig, type ImageObjectStore } from '../integrations/study-image-storage.js';
import { StudyImageProvider, studyImageConfig } from '../integrations/study-images.js';
import { IntegrationError } from '../integrations/errors.js';
import { reconcileManagerImage, reconcileManagerImageTerminal, recoverManagerImageArtifacts } from './cowriter-manager-tools.js';

interface ImageTask {church_id:string;id:string;content_id:string;actor_id:string;kind:'generate'|'edit';prompt:string;source_asset_id:string|null;attempts:number}

async function churchTransaction<T>(database:Database,churchId:string,callback:(client:PoolClient)=>Promise<T>):Promise<T> {
  const client=await database.pool.connect();
  try{await client.query('BEGIN');await client.query("SELECT set_config('app.church_id',$1,true),set_config('app.user_id','worker',true)",[churchId]);const result=await callback(client);await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
}

async function claim(database:Database,churchId:string):Promise<ImageTask|null> {
  return churchTransaction(database,churchId,async client=>{
    // An interrupted submission is not retried automatically because it may have been billed.
    await client.query("UPDATE study_image_tasks SET state='failed',error_code='submission_unknown',updated_at=now() WHERE church_id=$1 AND state='running' AND updated_at<now()-interval '5 minutes'",[churchId]);
    const task=(await client.query("SELECT * FROM study_image_tasks WHERE church_id=$1 AND state='queued' AND next_at<=now() ORDER BY next_at,created_at FOR UPDATE SKIP LOCKED LIMIT 1",[churchId])).rows[0] as ImageTask|undefined;
    if(!task)return null;
    const authority=(await client.query("SELECT 1 FROM memberships m JOIN aggregates a ON a.church_id=m.church_id AND a.id=$3 AND a.kind='content' AND a.status<>'cancelled' JOIN slots s ON s.church_id=a.church_id AND s.id=a.slot_id WHERE m.church_id=$1 AND m.user_id=$2 AND m.active AND 'content:edit'=ANY(m.capabilities) AND m.user_id=ANY(s.assignee_ids) AND s.deleted_at IS NULL AND s.withdrawn_at IS NULL",[churchId,task.actor_id,task.content_id])).rowCount;
    if(!authority){await client.query("UPDATE study_image_tasks SET state='failed',error_code='authority_changed',updated_at=now() WHERE church_id=$1 AND id=$2",[churchId,task.id]);return null;}
    const reserved=(await client.query('SELECT reserve_study_image_slot() AS allowed')).rows[0]?.allowed;
    if(!reserved)return null;
    await client.query("UPDATE study_image_tasks SET state='running',attempts=attempts+1,updated_at=now() WHERE church_id=$1 AND id=$2",[churchId,task.id]);
    return {...task,attempts:task.attempts+1};
  });
}

export async function runStudyImageTasks(database:Database,provider?:StudyImageProvider,objects?:ImageObjectStore):Promise<{steps:number}> {
  let imageProvider:StudyImageProvider,store:ImageObjectStore;
  try{imageProvider=provider??new StudyImageProvider(studyImageConfig());store=objects??new AzureImageObjectStore(studyImageStorageConfig().account);}catch{return {steps:0};}
  await recoverManagerImageArtifacts(database);
  const churches=(await database.pool.query('SELECT id FROM worker_churches()')).rows as {id:string}[];
  for(const {id:churchId} of churches){
    const task=await claim(database,churchId);if(!task)continue;
    let uploadedKey:string|null=null;
    try{
      let image;
      if(task.kind==='edit'){
        const source=await churchTransaction(database,churchId,async client=>(await client.query("SELECT blob_key,sha256,mime_type FROM study_image_assets WHERE church_id=$1 AND id=$2 AND content_id=$3 AND status IN ('proposed','attached')",[churchId,task.source_asset_id,task.content_id])).rows[0] as {blob_key:string;sha256:string;mime_type:'image/png'}|undefined);
        if(!source)throw new IntegrationError('IMAGE_SOURCE_MISSING','Source image is no longer available',409);
        const bytes=await store.get(source.blob_key);if(createHash('sha256').update(bytes).digest('hex')!==source.sha256)throw new IntegrationError('IMAGE_SOURCE_INVALID','Source image failed integrity verification',502);
        image=await imageProvider.edit({prompt:task.prompt,actorId:task.actor_id,image:bytes,mimeType:source.mime_type});
      }else image=await imageProvider.generate({prompt:task.prompt,actorId:task.actor_id});
      const assetId=randomUUID(),blobKey=imageBlobKey(churchId,assetId);await store.put(blobKey,image.bytes);uploadedKey=blobKey;
      const committed=await churchTransaction(database,churchId,async client=>{
        const active=(await client.query("SELECT 1 FROM study_image_tasks WHERE church_id=$1 AND id=$2 AND state='running' FOR UPDATE",[churchId,task.id])).rowCount;if(!active)return false;
        const authority=(await client.query("SELECT 1 FROM memberships m JOIN aggregates a ON a.church_id=m.church_id AND a.id=$3 AND a.kind='content' AND a.status<>'cancelled' JOIN slots s ON s.church_id=a.church_id AND s.id=a.slot_id WHERE m.church_id=$1 AND m.user_id=$2 AND m.active AND 'content:edit'=ANY(m.capabilities) AND m.user_id=ANY(s.assignee_ids) AND s.deleted_at IS NULL AND s.withdrawn_at IS NULL",[churchId,task.actor_id,task.content_id])).rowCount;
        if(!authority){await client.query("UPDATE study_image_tasks SET state='failed',error_code='authority_changed',updated_at=now() WHERE church_id=$1 AND id=$2",[churchId,task.id]);return false;}
        await client.query("INSERT INTO study_image_assets(church_id,id,content_id,actor_id,parent_asset_id,blob_key,sha256,mime_type,width,height,provider_request_id) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",[churchId,assetId,task.content_id,task.actor_id,task.source_asset_id,blobKey,image.sha256,image.mimeType,image.width,image.height,image.requestId]);
        await client.query("UPDATE study_image_tasks SET state='completed',asset_id=$3,input_tokens=$4,output_tokens=$5,updated_at=now() WHERE church_id=$1 AND id=$2",[churchId,task.id,assetId,image.usage?.inputTokens??null,image.usage?.outputTokens??null]);return true;
      });
      if(!committed){await store.remove(blobKey);uploadedKey=null;}
      else try{await reconcileManagerImage(database,churchId,task.actor_id,task.id,assetId,task.content_id);}catch{console.error('Manager image reconciliation failed');}
    }catch(error){
      if(uploadedKey){try{await store.remove(uploadedKey);}catch{/* Log without source data; orphan cleanup is an operator task. */}}
      const rateLimited=error instanceof IntegrationError&&error.code==='IMAGE_RATE_LIMITED';
      const code=error instanceof IntegrationError?error.code:'IMAGE_TASK_FAILED';
      const next=rateLimited&&task.attempts<3?'queued':'failed';
      await churchTransaction(database,churchId,async client=>{
        await client.query("UPDATE study_image_tasks SET state=$3,error_code=$4,next_at=CASE WHEN $3='queued' THEN now()+($5::integer*interval '1 second') ELSE next_at END,updated_at=now() WHERE church_id=$1 AND id=$2 AND state='running'",[churchId,task.id,next,code,rateLimited?Math.max(31,error.retryAfterSeconds??60):0]);
      });
      if(next==='failed')try{await reconcileManagerImageTerminal(database,churchId,task.actor_id,task.id,task.content_id);}catch{console.error('Manager image terminal reconciliation failed');}
    }
    return {steps:1};
  }
  return {steps:0};
}

export async function runStudyImageBlobCleanup(database:Database,objects?:ImageObjectStore):Promise<{removed:number}> {
  let store:ImageObjectStore;try{store=objects??new AzureImageObjectStore(studyImageStorageConfig().account);}catch{return {removed:0};}
  const churches=(await database.pool.query('SELECT church_id FROM study_image_cleanup_churches()')).rows as {church_id:string}[];
  let removed=0;
  for(const {church_id:churchId} of churches){
    const pending=await churchTransaction(database,churchId,async client=>(await client.query('SELECT id,blob_key FROM study_image_blob_deletions WHERE church_id=$1 ORDER BY created_at LIMIT 20',[churchId])).rows as {id:string;blob_key:string}[]);
    for(const item of pending){
      try{await store.remove(item.blob_key);await churchTransaction(database,churchId,async client=>{await client.query('DELETE FROM study_image_blob_deletions WHERE church_id=$1 AND id=$2',[churchId,item.id]);});removed++;}
      catch{/* Keep the deletion marker for the next worker pass. */}
    }
  }
  return {removed};
}
