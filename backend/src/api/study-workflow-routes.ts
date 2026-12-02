import { randomUUID } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { authenticate, csrf } from '../auth/routes.js';
import type { Database, Membership } from '../infrastructure/database.js';
import type { config } from '../infrastructure/config.js';
import { canonical, hash } from '../modules/revisions.js';
import { cancelWorkflow, configureWorkflow, confirmIntent, confirmWorkflow, newWorkflow, prepareConversationPlan, queuePlan, retryWorkflow, reviewPlan, workflowPermission, workflowRun, workflowView, type WorkflowRuntime } from '../modules/study-workflows.js';
import { workflowPlanSchema } from '../../contracts/study-workflow.js';
import { demand } from './errors.js';
import { studyWorkflowConfig } from '../integrations/workflow-runtime.js';
import { transcriptText } from '../integrations/cowriter.js';
import { sourceReferences } from '../integrations/study-workflow.js';
import { executeManagerImage, executeManagerPublish, executeManagerRevision, executeManagerReviewRequest } from '../modules/cowriter-manager-tools.js';
import { managerLedgerSchema } from '../modules/cowriter-manager-plan.js';
import { videoSourceIdsSchema } from '../modules/cowriter-video-evidence.js';

const uuid=z.string().uuid();
const versioned=z.object({version:z.number().int().positive()});
export async function studyWorkflowRoutes(app:FastifyInstance,database:Database,settings:ReturnType<typeof config>,clock=()=>new Date(),runtime:WorkflowRuntime=studyWorkflowConfig) {
  const prefix='/v1/churches/:churchId/study-workflows';
  async function context(request:FastifyRequest,write=false){const session=await authenticate(database,request);if(write)csrf(request,session,settings.appOrigin);return {...z.object({churchId:uuid,id:uuid.optional()}).parse(request.params),actorId:session.userId};}
  app.get(prefix,async request=>{
    const ctx=await context(request);
    return database.transaction(ctx.churchId,ctx.actorId,async(client,member)=>{
      workflowPermission(member);
      const rows=(await client.query("SELECT id,state,version,created_at,expires_at,tokens_used,error,plan->>'theme' AS theme FROM study_workflows WHERE church_id=$1 AND state<>'erased' AND expires_at>now() ORDER BY updated_at DESC",[ctx.churchId])).rows;
      let configured=false;try{runtime();configured=true;}catch{/* Configuration is reported without secrets. */}
      return {items:rows,configured};
    });
  });
  app.get(prefix+'/:id',async request=>{
    const ctx=await context(request);return database.transaction(ctx.churchId,ctx.actorId,async(client,member)=>{workflowPermission(member);return workflowView(client,await workflowRun(client,ctx.churchId,ctx.id!));});
  });
  type Action=(client:PoolClient,member:Membership,ctx:{churchId:string;id?:string},request:FastifyRequest)=>Promise<string>;
  function command(path:string,action:Action,erasing=false){
    app.post(prefix+path,{bodyLimit:7_000_000},async request=>{
      const ctx=await context(request,true);const key=z.string().min(8).max(200).parse(request.headers['idempotency-key']);
      const requestHash=hash(canonical(request.body??{}));const operation=request.url.split('?')[0]!;
      return database.transaction(ctx.churchId,ctx.actorId,async(client,member)=>{
        workflowPermission(member);
        await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`workflow-command:${ctx.churchId}:${ctx.actorId}:${operation}:${key}`]);
        const prior=(await client.query('SELECT * FROM study_workflow_commands WHERE church_id=$1 AND actor_id=$2 AND command=$3 AND key=$4',[ctx.churchId,ctx.actorId,operation,key])).rows[0];
        let id:string;
        if(prior){demand(prior.request_hash===requestHash,409,'idempotency_conflict','This command key was already used with different input');id=prior.run_id;}
        else{if(['','/chat','/:id/setup','/:id/prepare','/:id/discuss','/:id/confirm','/:id/retry'].includes(path))runtime();id=await action(client,member,ctx,request);await client.query('INSERT INTO study_workflow_commands(church_id,id,actor_id,command,key,request_hash,run_id) VALUES($1,$2,$3,$4,$5,$6,$7)',[ctx.churchId,randomUUID(),ctx.actorId,operation,key,requestHash,id]);}
        return erasing?{erased:true}:workflowView(client,await workflowRun(client,ctx.churchId,id));
      });
    });
  }
  command('',async(client,member,ctx,request)=>{
    const input=z.object({seriesId:uuid.optional(),createNewSeries:z.boolean().optional(),assigneeId:z.string().min(1).max(200),localTime:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),task:z.string().trim().min(1).max(2000),sourceText:z.string().max(6*1024*1024).optional(),librarySourceId:uuid.optional(),videoSourceIds:videoSourceIdsSchema.optional(),reviewed:z.literal(true),rightsConfirmed:z.literal(true),batch:z.boolean().optional(),filename:z.string().max(200).optional()}).strict().parse(request.body);
    demand(!(input.sourceText&&input.librarySourceId)&&(input.sourceText||input.librarySourceId||input.videoSourceIds?.length),422,'one_source_required','Choose reviewed text, a reviewed library source, or a primary video.');
    demand(!input.filename||/\.(?:txt|docx|pdf)$/i.test(input.filename),422,'text_only','Choose a Word document or PDF');
    return newWorkflow(client,member,ctx.churchId,input,clock());
  });
  command('/:id/discuss',async(client,member,ctx,request)=>{
    const input=versioned.extend({task:z.string().trim().min(1).max(2000),videoSourceIds:videoSourceIdsSchema.optional()}).strict().parse(request.body);const run=await workflowRun(client,ctx.churchId,ctx.id!);
    demand(run.version===input.version,409,'workflow_version','A newer workflow version exists. Reload before changing direction.');await queuePlan(client,member,run,input.task,false,input.videoSourceIds);return run.id;
  });
  command('/:id/source',async(client,member,ctx,request)=>{
    const input=versioned.extend({sourceText:z.string().min(1).max(6*1024*1024),filename:z.string().max(200),reviewed:z.literal(true),rightsConfirmed:z.literal(true)}).strict().parse(request.body);
    demand(/\.(?:docx|pdf)$/i.test(input.filename),422,'unsupported_file','Choose a Word document or PDF');
    const run=await workflowRun(client,ctx.churchId,ctx.id!);
    demand(run.version===input.version,409,'workflow_version','Reload the latest conversation before attaching a document');
    demand(!run.plan&&!run.mapping.length&&!['plan_queued','planning','queued','generating'].includes(run.state),409,'source_unavailable','Wait for the current reply before attaching a document');
    const text=transcriptText(input.sourceText),digest=hash(text),sourceId=randomUUID();
    await client.query('INSERT INTO study_workflow_sources(church_id,id,run_id,actor_id,text,sha256,allowed_references) VALUES($1,$2,$3,$4,$5,$6,$7)',[ctx.churchId,sourceId,run.id,member.userId,text,digest,JSON.stringify(sourceReferences(text))]);
    await client.query('UPDATE study_workflows SET source_id=$3,source_hash=$4,source_reviewed=true,conversation_source=false,version=version+1 WHERE church_id=$1 AND id=$2',[ctx.churchId,run.id,sourceId,digest]);
    return run.id;
  });
  command('/chat',async(client,member,ctx,request)=>{
    const input=z.object({task:z.string().trim().min(1).max(2000),batch:z.boolean().optional(),selectedStudyId:uuid.optional(),videoSourceIds:videoSourceIdsSchema.optional()}).strict().parse(request.body);
    return newWorkflow(client,member,ctx.churchId,{task:input.task,assigneeId:member.userId,localTime:'08:00',clarificationOnly:true,createNewSeries:true,batch:input.batch,selectedStudyId:input.selectedStudyId,videoSourceIds:input.videoSourceIds},clock());
  });
  command('/:id/setup',async(client,member,ctx,request)=>{
    const input=versioned.extend({seriesId:uuid.optional(),createNewSeries:z.boolean().optional(),localTime:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),task:z.string().trim().max(2000).optional(),sourceText:z.string().max(6*1024*1024).optional(),librarySourceId:uuid.optional(),videoSourceIds:videoSourceIdsSchema.optional(),reviewed:z.literal(true),rightsConfirmed:z.literal(true)}).strict().parse(request.body);
    const run=await workflowRun(client,ctx.churchId,ctx.id!);demand(run.version===input.version,409,'workflow_version','A newer conversation version exists. Review the latest reply.');
    demand(!(input.sourceText&&input.librarySourceId)&&(input.sourceText||input.librarySourceId||input.videoSourceIds?.length||run.video_source_ids?.length),422,'one_source_required','Choose reviewed text, a reviewed library source, or a primary video.');
    await configureWorkflow(client,member,run,input);return run.id;
  });
  command('/:id/prepare',async(client,member,ctx,request)=>{
    const input=versioned.extend({videoSourceIds:videoSourceIdsSchema.optional()}).strict().parse(request.body);const run=await workflowRun(client,ctx.churchId,ctx.id!);demand(run.version===input.version,409,'workflow_version','Review the latest conversation before preparing its plan');
    await prepareConversationPlan(client,member,run,input.videoSourceIds);return run.id;
  });
  command('/:id/plan',async(client,member,ctx,request)=>{
    const input=versioned.extend({plan:workflowPlanSchema}).strict().parse(request.body);const run=await workflowRun(client,ctx.churchId,ctx.id!);
    demand(run.version===input.version,409,'workflow_version','A newer workflow version exists. Reload before changing direction.');await reviewPlan(client,member,run,input.plan);return run.id;
  });
  command('/:id/intent',async(client,member,ctx,request)=>{
    const input=versioned.extend({planHash:z.string().length(64),confirmed:z.literal(true),reviewedSource:z.boolean().optional(),createDraft:z.boolean().optional()}).strict().parse(request.body);const run=await workflowRun(client,ctx.churchId,ctx.id!);
    demand(run.version===input.version,409,'workflow_version','Review the latest understanding before confirming');await confirmIntent(client,member,run,input.planHash,input.reviewedSource);
    if(input.createDraft){
      let current=await workflowRun(client,ctx.churchId,run.id);
      demand(current.plan,409,'direction_required','Review the proposed plan before creating the draft');
      await reviewPlan(client,member,current,current.plan);
      current=await workflowRun(client,ctx.churchId,run.id);
      await confirmWorkflow(client,member,current,{planHash:hash(canonical(current.plan)),sourceHash:current.source_hash,profileHash:current.profile_hash});
    }
    return run.id;
  });
  command('/:id/confirm',async(client,member,ctx,request)=>{
    const input=versioned.extend({planHash:z.string().length(64),sourceHash:z.string().length(64),profileHash:z.string().length(64),confirmed:z.literal(true)}).strict().parse(request.body);const run=await workflowRun(client,ctx.churchId,ctx.id!);
    demand(run.version===input.version,409,'workflow_version','The plan version changed. Review it again.');await confirmWorkflow(client,member,run,input);return run.id;
  });
  command('/:id/cancel',async(client,member,ctx,request)=>{const input=versioned.strict().parse(request.body);const run=await workflowRun(client,ctx.churchId,ctx.id!);demand(input.version===run.version,409,'workflow_version','Reload the current workflow before canceling');await cancelWorkflow(client,member,run);return run.id;});
  command('/:id/manager/attach-image',async(client,member,ctx,request)=>{
    const input=versioned.extend({taskId:z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),baseRevisionId:uuid,assetId:uuid,altText:z.string().trim().min(10).max(500),confirmed:z.literal(true)}).strict().parse(request.body);
    const run=await workflowRun(client,ctx.churchId,ctx.id!);
    demand(run.version===input.version,409,'workflow_version','Reload the current Co-Writer plan before attaching an image');
    const plan=run.manager_plan;const task=plan?.tasks.find(item=>item.id===input.taskId);
    demand(plan&&task?.action==='attach_image'&&task.targetId&&run.mapping.some(item=>item.contentId===task.targetId),422,'manager_attach_unavailable','Choose a generated image for a saved study');
    const base=(await client.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2 AND aggregate_id=$3',[ctx.churchId,input.baseRevisionId,task.targetId])).rows[0];
    demand(base,404,'revision_unavailable','The selected study revision is unavailable');
    const payload={...base.payload,image:{assetId:input.assetId,altText:input.altText}};
    const result=await executeManagerRevision(client,member,ctx.churchId,run.id,plan,input.taskId,input.baseRevisionId,payload,z.string().parse(request.headers['idempotency-key']));
    await client.query('UPDATE study_workflows SET mapping=$3::jsonb WHERE church_id=$1 AND id=$2',[ctx.churchId,run.id,JSON.stringify(run.mapping.map(item=>item.contentId===result.contentId?{...item,revisionId:result.revisionId}:item))]);
    const current=managerLedgerSchema.parse((await client.query('SELECT manager_ledger FROM study_workflows WHERE church_id=$1 AND id=$2',[ctx.churchId,run.id])).rows[0].manager_ledger);
    if(run.state==='partially_completed'&&plan.tasks.every(item=>current.completed.includes(item.id))&&!run.orchestration.some(item=>item.errorCode==='capability_unavailable'||item.id==='publish'))await client.query("UPDATE study_workflows SET state='drafts_saved',messages=messages||$3::jsonb WHERE church_id=$1 AND id=$2",[ctx.churchId,run.id,JSON.stringify([{role:'assistant',text:'The reviewed image was attached to the saved draft. The new revision is ready for pastoral review.'}])]);
    return run.id;
  });
  command('/:id/manager/adjust-image',async(client,member,ctx,request)=>{
    const input=versioned.extend({taskId:z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),assetId:uuid,prompt:z.string().trim().min(1).max(2000)}).strict().parse(request.body);
    const run=await workflowRun(client,ctx.churchId,ctx.id!);
    demand(run.version===input.version,409,'workflow_version','Reload the current image before adjusting it');
    const plan=run.manager_plan,task=plan?.tasks.find(item=>item.id===input.taskId);
    const ledger=managerLedgerSchema.parse(run.manager_ledger);
    demand(plan&&task?.action==='generate_image'&&task.targetId&&ledger.completed.includes(task.id)&&ledger.artifacts?.some(item=>item.taskId===task.id&&item.artifactId===input.assetId),409,'image_candidate_unverified','Choose the current generated candidate');
    const attach=plan.tasks.find(item=>item.action==='attach_image'&&item.dependsOn.includes(task.id));
    demand(attach&&!ledger.completed.includes(attach.id),409,'image_already_confirmed','This image has already been confirmed');
    const reset=managerLedgerSchema.parse({...ledger,completed:ledger.completed.filter(id=>id!==task.id),artifacts:ledger.artifacts?.filter(item=>item.taskId!==task.id),synthesis:undefined});
    await client.query('UPDATE study_workflows SET manager_ledger=$3::jsonb,version=version+1 WHERE church_id=$1 AND id=$2',[ctx.churchId,run.id,JSON.stringify(reset)]);
    await executeManagerImage(client,member,ctx.churchId,run.id,plan,task.id,{prompt:`Adjust this study visual: ${input.prompt}. Keep one simple subject, uncluttered background, no text, dates, panels, collage, infographic or study layout.`,sourceAssetId:input.assetId,rightsConfirmed:true},z.string().parse(request.headers['idempotency-key']));
    return run.id;
  });
  command('/:id/manager/request-review',async(client,member,ctx,request)=>{
    const input=versioned.extend({taskId:z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),revisionId:uuid,approverId:z.string().min(1).max(200),note:z.string().max(10000).default(''),confirmed:z.literal(true)}).strict().parse(request.body);
    const run=await workflowRun(client,ctx.churchId,ctx.id!);
    demand(run.version===input.version,409,'workflow_version','Reload the Co-Writer plan before requesting review');
    const plan=run.manager_plan;const task=plan?.tasks.find(item=>item.id===input.taskId);
    demand(plan&&task?.action==='request_review'&&task.targetId&&run.mapping.some(item=>item.contentId===task.targetId),422,'manager_review_unavailable','Choose a saved study from this Co-Writer plan');
    const result=await executeManagerReviewRequest(client,member,ctx.churchId,run.id,plan,input.taskId,input.revisionId,input.approverId,input.note,z.string().parse(request.headers['idempotency-key']));
    await client.query('UPDATE study_workflows SET messages=messages||$3::jsonb WHERE church_id=$1 AND id=$2',[ctx.churchId,run.id,JSON.stringify([{role:'assistant',text:`Review requested for the current saved revision. Request ${result.id} is awaiting the assigned reviewer; no approval or publication has occurred.`}])]);
    return run.id;
  });
  command('/:id/manager/publish',async(client,member,ctx,request)=>{
    const input=versioned.extend({taskId:z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),expectedEtag:z.string().min(8).max(200),revisionId:uuid,approvalId:uuid,confirmed:z.literal(true)}).strict().parse(request.body);
    const run=await workflowRun(client,ctx.churchId,ctx.id!);
    demand(run.version===input.version,409,'workflow_version','Reload the Co-Writer plan before publishing');
    const plan=run.manager_plan;const task=plan?.tasks.find(item=>item.id===input.taskId);
    demand(plan?.intent==='publish'&&task?.action==='publish_study'&&task.targetId,422,'manager_publish_unavailable','Choose an approved saved study from an explicit publish plan');
    const result=await executeManagerPublish(client,member,ctx.churchId,run.id,plan,input.taskId,input.expectedEtag,input.revisionId,input.approvalId,input.confirmed,z.string().parse(request.headers['idempotency-key']));
    await client.query("UPDATE study_workflows SET state='drafts_saved',messages=messages||$3::jsonb WHERE church_id=$1 AND id=$2",[ctx.churchId,run.id,JSON.stringify([{role:'assistant',text:`Published the exact approved revision. Publication ${result.publicationId} was verified and no other study was changed.`}])]);
    return run.id;
  });
  command('/:id/retry',async(client,member,ctx,request)=>{const input=versioned.strict().parse(request.body);const run=await workflowRun(client,ctx.churchId,ctx.id!);demand(input.version===run.version,409,'workflow_version','Reload the current workflow before retrying');await retryWorkflow(client,member,run);return run.id;});
  command('/:id/erase',async(client,_member,ctx,request)=>{
    z.object({confirmed:z.literal(true)}).strict().parse(request.body);const run=await workflowRun(client,ctx.churchId,ctx.id!);
    await client.query('SELECT study_workflow_erase_run($1,$2)',[ctx.churchId,run.id]);return run.id;
  },true);
}
