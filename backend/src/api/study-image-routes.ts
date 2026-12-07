import { studyReader } from "../auth/study-reader.js";
import { createHash } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { authenticate, csrf } from '../auth/routes.js';
import type { Database } from '../infrastructure/database.js';
import { requireCapability } from '../infrastructure/database.js';
import type { config } from '../infrastructure/config.js';
import { audit, loadAggregate, matchVersion, requireEditor } from '../modules/editorial.js';
import { queueStudyImage, safeImageTask as safeTask } from '../modules/study-image-queue.js';
import { saveRevision } from '../modules/save-revision.js';
import { AzureImageObjectStore, studyImageStorageConfig, type ImageObjectStore } from '../integrations/study-image-storage.js';
import { studyImageQueueEnabled } from '../integrations/study-images.js';
import { demand } from './errors.js';

const uuid=z.string().uuid();
const params=z.object({churchId:uuid,contentId:uuid,assetId:uuid.optional(),taskId:uuid.optional()});
const request=z.object({prompt:z.string().trim().min(1).max(4000),sourceAssetId:uuid.optional(),rightsConfirmed:z.literal(true).optional()}).strict();
const attachment=z.object({altText:z.string().trim().min(10).max(500)}).strict();

export async function studyImageRoutes(app:FastifyInstance,database:Database,settings:ReturnType<typeof config>,objects?:ImageObjectStore) {
  const base='/v1/churches/:churchId/content/:contentId/images';
  const store=()=>objects??new AzureImageObjectStore(studyImageStorageConfig().account);
  const context=async(request:FastifyRequest,write=false)=>{const session=await authenticate(database,request);if(write)csrf(request,session,settings.appOrigin);return {...params.parse(request.params),actorId:session.userId};};

  app.post(base+'/tasks',async(request,reply)=>{
    const ctx=await context(request,true),body=requestSchema(request.body),key=z.string().min(8).max(200).parse(request.headers['idempotency-key']);
    const result=await database.transaction(ctx.churchId,ctx.actorId,async(client,member)=>{
      return queueStudyImage(client,member,ctx.churchId,ctx.contentId,body,key);
    });
    return reply.code(202).send(result);
  });

  app.get(base+'/tasks/:taskId',async request=>{
    const ctx=await context(request);return database.transaction(ctx.churchId,ctx.actorId,async(client,member)=>{
      requireCapability(member,'workspace:read');await loadAggregate(client,ctx.churchId,ctx.contentId,'content');
      const row=(await client.query('SELECT * FROM study_image_tasks WHERE church_id=$1 AND id=$2 AND content_id=$3',[ctx.churchId,ctx.taskId,ctx.contentId])).rows[0];demand(row,404,'image_task_not_found','Image task not found');return safeTask(row);
    });
  });

  app.get(base+'/tasks',async request=>{
    const ctx=await context(request);return database.transaction(ctx.churchId,ctx.actorId,async(client,member)=>{
      requireCapability(member,'workspace:read');await loadAggregate(client,ctx.churchId,ctx.contentId,'content');
      const rows=(await client.query('SELECT * FROM study_image_tasks WHERE church_id=$1 AND content_id=$2 ORDER BY created_at DESC LIMIT 30',[ctx.churchId,ctx.contentId])).rows;
      return {items:rows.map(safeTask)};
    });
  });

  app.post(base+'/tasks/:taskId/cancel',async request=>{
    const ctx=await context(request,true);return database.transaction(ctx.churchId,ctx.actorId,async(client,member)=>{
      const aggregate=await loadAggregate(client,ctx.churchId,ctx.contentId,'content');await requireEditor(client,aggregate,member);
      const row=(await client.query("UPDATE study_image_tasks SET state='canceled',updated_at=now() WHERE church_id=$1 AND id=$2 AND content_id=$3 AND actor_id=$4 AND state IN ('queued','running') RETURNING *",[ctx.churchId,ctx.taskId,ctx.contentId,ctx.actorId])).rows[0];
      demand(row,409,'image_task_not_cancelable','This task is no longer cancelable');await audit(client,ctx.churchId,ctx.actorId,'study_image.canceled',ctx.taskId!,{});return safeTask(row);
    });
  });

  app.get(base,async request=>{
    const ctx=await context(request);return database.transaction(ctx.churchId,ctx.actorId,async(client,member)=>{
      requireCapability(member,'workspace:read');await loadAggregate(client,ctx.churchId,ctx.contentId,'content');
      const rows=(await client.query('SELECT id,parent_asset_id,sha256,width,height,status,created_at FROM study_image_assets WHERE church_id=$1 AND content_id=$2 ORDER BY created_at DESC LIMIT 100',[ctx.churchId,ctx.contentId])).rows;
      let configured=false;try{studyImageQueueEnabled();studyImageStorageConfig();configured=true;}catch{/* Keep existing assets readable when generation is disabled. */}
      return {configured,items:rows.map(row=>({id:row.id,parentAssetId:row.parent_asset_id,sha256:row.sha256,width:row.width,height:row.height,status:row.status,createdAt:row.created_at}))};
    });
  });

  app.post(base+'/:assetId/attach',async(request,reply)=>{
    const ctx=await context(request,true),body=attachment.parse(request.body);
    const result=await database.transaction(ctx.churchId,ctx.actorId,async(client,member)=>{
      const aggregate=await loadAggregate(client,ctx.churchId,ctx.contentId,'content',true);matchVersion(aggregate,request.headers['if-match']);await requireEditor(client,aggregate,member);
      const asset=(await client.query("SELECT id FROM study_image_assets WHERE church_id=$1 AND id=$2 AND content_id=$3 AND status IN ('proposed','attached')",[ctx.churchId,ctx.assetId,ctx.contentId])).rows[0];demand(asset,404,'image_not_found','Image proposal not found for this study');
      const head=(await client.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2',[ctx.churchId,aggregate.head_revision_id])).rows[0];
      const saved=await saveRevision(client,aggregate,member,{baseRevisionId:aggregate.head_revision_id,payload:{...head.payload,image:{assetId:asset.id,altText:body.altText}}});
      await client.query("UPDATE study_image_assets SET status='attached' WHERE church_id=$1 AND id=$2",[ctx.churchId,ctx.assetId]);
      await audit(client,ctx.churchId,ctx.actorId,'study_image.attached',asset.id,{contentId:ctx.contentId,revisionId:saved.headRevisionId});return saved;
    });return reply.code(201).send(result);
  });

  app.get(base+'/:assetId/file',async(request,reply)=>{
    const ctx=await context(request);const asset=await database.transaction(ctx.churchId,ctx.actorId,async(client,member)=>{
      requireCapability(member,'workspace:read');await loadAggregate(client,ctx.churchId,ctx.contentId,'content');
      const row=(await client.query("SELECT blob_key,sha256 FROM study_image_assets WHERE church_id=$1 AND id=$2 AND content_id=$3 AND status IN ('proposed','attached')",[ctx.churchId,ctx.assetId,ctx.contentId])).rows[0];demand(row,404,'image_not_found','Image not found');return row as {blob_key:string;sha256:string};
    });
    const bytes=await store().get(asset.blob_key);demand(createHash('sha256').update(bytes).digest('hex')===asset.sha256,502,'image_integrity','Image bytes failed integrity verification');
    return reply.type('image/png').header('Content-Disposition','inline').send(bytes);
  });

  app.get('/v1/public/churches/:slug/studies/:publicationId/image',async(request,reply)=>{
    const input=z.object({slug:z.string().max(100),publicationId:uuid}).parse(request.params);
    const reader=await studyReader(database,request,input.slug);const churchId=reader.churchId;
    const client=await database.pool.connect();let asset:{blob_key:string;sha256:string}|undefined;
    try{await client.query('BEGIN');await client.query("SELECT set_config('app.church_id',$1,true),set_config('app.user_id',$2,true)",[churchId,reader.actorId]);asset=(await client.query(`SELECT a.blob_key,a.sha256 FROM publications p JOIN aggregates c ON c.church_id=p.church_id AND c.id=p.content_id AND c.live_publication_id=p.id JOIN slots s ON s.church_id=c.church_id AND s.id=c.slot_id JOIN revisions r ON r.church_id=p.church_id AND r.id=p.revision_id JOIN study_image_assets a ON a.church_id=p.church_id AND a.content_id=p.content_id AND a.id=(r.payload->'image'->>'assetId')::uuid WHERE p.church_id=$1 AND p.id=$2 AND s.deleted_at IS NULL AND s.withdrawn_at IS NULL AND a.status='attached'`,[churchId,input.publicationId])).rows[0];await client.query('COMMIT');}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
    demand(asset,404,'image_not_found','Published image not found');const bytes=await store().get(asset.blob_key);
    demand(createHash('sha256').update(bytes).digest('hex')===asset.sha256,502,'image_integrity','Image bytes failed integrity verification');return reply.type('image/png').header('Content-Disposition','inline').send(bytes);
  });
}

function requestSchema(value:unknown){const body=request.parse(value);demand(!body.sourceAssetId||body.rightsConfirmed,422,'image_rights_required','Confirm your right to edit this image');return body;}
