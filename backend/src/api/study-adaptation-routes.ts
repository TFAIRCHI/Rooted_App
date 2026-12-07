import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import type {FastifyInstance} from 'fastify';
import {tenantRoutes} from './tenant-boundary.js';
import {requireCapability,type Database} from '../infrastructure/database.js';
import type {config} from '../infrastructure/config.js';
import {loadAggregate,requireEditor,createContent,matchVersion,audit} from '../modules/editorial.js';
import {insertRevision,blankPlan} from '../modules/revisions.js';
import {saveRevision} from '../modules/save-revision.js';
import {contentPayloadSchema} from '../../contracts/payloads.js';
import {resolveCivilTime} from '../integrations/time.js';
import {demand} from './errors.js';
import {bindVideoSourceToStudy} from '../modules/video-sources.js';
export async function studyAdaptationRoutes(app:FastifyInstance,database:Database,settings:ReturnType<typeof config>){
 const routes=tenantRoutes(app,database,settings);
 routes.command('/content/:id/adapt',async({client,member,churchId,id,request})=>{
  for(const capability of ['series:manage','plans:edit','content:edit'])requireCapability(member,capability);
  const input=z.object({baseRevisionId:z.string().uuid(),audience:z.string().trim().min(1).max(200),localDate:z.iso.date(),localTime:z.string().regex(/^\d{2}:\d{2}$/),distribution:contentPayloadSchema.shape.distribution.unwrap()}).strict().parse(request.body);
  const source=await loadAggregate(client,churchId,id!,'content',true);await requireEditor(client,source,member);matchVersion(source,request.headers['if-match']);
  demand(source.head_revision_id===input.baseRevisionId,409,'base_revision_changed','Reload the latest study before adapting it');
  const slot=(await client.query('SELECT * FROM slots WHERE church_id=$1 AND id=$2',[churchId,source.slot_id])).rows[0];
  const calendar={localDate:input.localDate,localTime:input.localTime,timeZone:slot.time_zone};resolveCivilTime({localDate:calendar.localDate,localTime:calendar.localTime,zone:calendar.timeZone});
  const sourceRevision=(await client.query('SELECT payload,hash FROM revisions WHERE church_id=$1 AND id=$2',[churchId,source.head_revision_id])).rows[0];
  const slotId=randomUUID(),planId=randomUUID();
  await client.query('INSERT INTO slots(church_id,id,series_id,local_date,local_time,time_zone,assignee_ids) VALUES($1,$2,$3,$4,$5,$6,$7)',[churchId,slotId,slot.series_id,calendar.localDate,calendar.localTime,calendar.timeZone,[member.userId]]);
  await client.query("INSERT INTO aggregates(church_id,id,kind,slot_id) VALUES($1,$2,'plan',$3)",[churchId,planId,slotId]);
  const snapshot=[{kind:'study_adaptation',aggregateId:source.id,revisionId:source.head_revision_id,revisionHash:sourceRevision.hash}];
  const planRevision=await insertRevision(client,{churchId,aggregateId:planId,kind:'plan',number:1,authorId:member.userId,payload:{...blankPlan(),title:String(sourceRevision.payload.title??'Adapted study').slice(0,500)},calendar,sourceSnapshot:snapshot});
  await client.query('UPDATE aggregates SET head_revision_id=$3 WHERE church_id=$1 AND id=$2',[churchId,planId,planRevision]);
  const created=await createContent(client,await loadAggregate(client,churchId,planId),member);
  const payload=contentPayloadSchema.parse({...sourceRevision.payload,audience:input.audience,distribution:input.distribution,image:undefined});
  const reboundSources=new Map<string,string>();
  for(const block of payload.blocks??[]){
    block.id=randomUUID();
    if(!block.video)continue;
    const originalSource=block.video.sourceId;
    let reboundId=reboundSources.get(originalSource);
    if(!reboundId){
      const rebound=await bindVideoSourceToStudy(client,churchId,member,originalSource,created.id);
      reboundId=rebound.id;
      reboundSources.set(originalSource,reboundId);
    }
    block.video.sourceId=reboundId;
    block.video.reviewStatus='pending';
  }
  const content=await saveRevision(client,await loadAggregate(client,churchId,created.id),member,{baseRevisionId:created.headRevisionId,payload,sourceSnapshot:snapshot});
  await audit(client,churchId,member.userId,'study.adapted',content.id,{sourceId:source.id,sourceRevisionId:source.head_revision_id,audience:input.audience,slotId});
  return {status:201,body:{slotId,contentId:content.id,localDate:calendar.localDate,approvalRequired:true}};
 });
}
