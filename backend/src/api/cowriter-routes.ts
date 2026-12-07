import { randomUUID } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { authenticate, csrf } from '../auth/routes.js';
import { Database, requireCapability, type Membership } from '../infrastructure/database.js';
import type { config } from '../infrastructure/config.js';
import { demand } from './errors.js';
import { aggregateDto, audit, loadAggregate, lockAggregate, matchVersion, requireEditor } from '../modules/editorial.js';
import { saveRevision } from '../modules/save-revision.js';
import { canonical, hash } from '../modules/revisions.js';
import { CowriterAdapter, cowriterConfig, demoProfile, transcriptText, type ChatInput } from '../integrations/cowriter.js';
import { IntegrationError } from '../integrations/errors.js';
import { studyFields, type AIProposal, type AIRequest, type OpenAIConfig } from '../integrations/ai.js';
import { actionInput, applyCowriterAction, previewCowriterAction } from './cowriter-actions.js';
import { CowriterManagerPlanner, managerLedgerSchema, type ManagerLedger, type ProposedManagerPlan } from '../modules/cowriter-manager-plan.js';
import { resolveKjv } from '../integrations/kjv.js';
import { sourceReferences } from '../integrations/study-workflow.js';
import { contentPayloadSchema } from '../../contracts/payloads.js';
import { collectVideoSources, requestedVideoRole, videoClipAvailability, videoFeatureEnabled } from '../modules/cowriter-video-evidence.js';
import { applyStudyEdit, proposeSavedStudyEdit, type StudyEdit } from '../modules/cowriter-study-edits.js';
import { applyVideoEdit, mentionsVideo, planVideoEdit, type VideoProposal } from '../modules/cowriter-video-edits.js';
import { extractYoutubeUrls, listVideoSources, normalizeYoutubeUrl } from '../modules/video-sources.js';

const uuid = z.string().uuid();
const messageSchema = z.object({ conversationId: uuid, kind: z.enum(['chat', 'weekly', 'draft']), task: z.string().trim().min(1).max(2000), baseRevisionId: uuid, selectedBlockId:uuid.optional(), savedStudyEdit:z.literal(true).optional() }).strict().refine(input=>!input.savedStudyEdit || input.kind==='chat');
interface Conversation { id: string; aggregate_id: string; source_id: string | null; source_hash: string | null; messages: ChatInput['history']; expires_at: Date }
interface StoredRequest { selected_block_id?:string|null; id: string; status: string; result: unknown; error_message: string | null; reservation: number; budget_period: string; base_revision_id: string; source_id: string | null; source_hash: string | null; profile_version: string; request_hash: string; manager_plan:ProposedManagerPlan|null;manager_ledger:unknown }
export type CowriterRuntime = () => OpenAIConfig;

async function authorized(client: PoolClient, member: Membership, churchId: string, studyId: string, editable = false) {
  requireCapability(member, 'ai:use');
  const aggregate = await loadAggregate(client, churchId, studyId, 'content');
  await requireEditor(client, aggregate, member);
  if (editable) demand(['draft', 'changes_requested'].includes(aggregate.status) && !aggregate.live_publication_id, 409, 'study_not_editable', 'Use an unpublished editable draft for AI suggestions');
  return aggregate;
}
async function conversation(client: PoolClient, churchId: string, id: string, studyId: string): Promise<Conversation> {
  const row = (await client.query('SELECT * FROM cowriter_conversations WHERE church_id=$1 AND id=$2 AND aggregate_id=$3 AND NOT cleared AND expires_at>now() AND selected_date=(SELECT s.local_date FROM aggregates a JOIN slots s ON s.church_id=a.church_id AND s.id=a.slot_id WHERE a.church_id=$1 AND a.id=$3) FOR UPDATE', [churchId, id, studyId])).rows[0];
  demand(row, 404, 'conversation_not_found', 'Conversation expired or unavailable. Start a new conversation.');
  return row;
}
async function source(client: PoolClient, churchId: string, conv: Conversation) {
  if (!conv.source_id) return null;
  const row = (await client.query('SELECT * FROM cowriter_sources WHERE church_id=$1 AND id=$2 AND conversation_id=$3', [churchId, conv.source_id, conv.id])).rows[0];
  demand(row && row.sha256 === conv.source_hash && hash(row.text) === row.sha256, 409, 'source_changed', 'Reviewed source changed; confirm it again');
  return row as { id: string; text: string; sha256: string };
}
function view(row: StoredRequest) { return { id: row.id, status: row.status, result: row.result, error: row.error_message, managerPlan:row.manager_plan, managerLedger:managerLedgerSchema.parse(row.manager_ledger) }; }
function existingStudySource(payload: Record<string, unknown>): string {
  const reading=Array.isArray(payload.references)?payload.references.filter((reference):reference is string=>typeof reference==='string').map(resolveKjv).find(Boolean):null;
  return ['Title', String(payload.title ?? ''), 'References', Array.isArray(payload.references) ? payload.references.join(', ') : '', 'Verified KJV reading',reading?reading.verses.map(verse=>`${verse.number} ${verse.text}`).join('\n'):'','Body', String(payload.body ?? ''), 'Reflection', String(payload.reflection ?? ''), 'Discussion', String(payload.discussionQuestion ?? ''), 'Application', String(payload.application ?? '')].join('\n').slice(0, 4000);
}
function selectedRewriteLedger(plan:ProposedManagerPlan,studyId:string,revisionId:string,sourceId:string,sourceText:string,profileVersion:string):ManagerLedger{
  demand(plan.tasks.some(task=>task.action==='revise_study'&&task.targetId===studyId),422,'manager_rewrite_required','The manager did not select a supported rewrite task');
  demand(plan.tasks.every(task=>['read_source','read_study','verify_scripture','review_theology','revise_study'].includes(task.action)),422,'manager_selected_action_unavailable','Use the guided Co-Writer for this requested operation');
  const completed:string[]=[],artifacts:{taskId:string;artifactId:string}[]=[];
  for(let pass=0;pass<plan.tasks.length;pass++){
    let progressed=false;
    for(const task of plan.tasks){
      if(completed.includes(task.id)||!task.dependsOn.every(id=>completed.includes(id)))continue;
      let artifactId:string|null=null;
      if(task.action==='read_study')artifactId=revisionId;
      if(task.action==='read_source')artifactId=sourceId;
      if(task.action==='verify_scripture'){
        const readings=sourceReferences(sourceText).map(resolveKjv);
        demand(readings.length>0&&readings.every(Boolean),422,'scripture_unverified','The reviewed source contains a Scripture reference that cannot be verified locally');
        artifactId=hash(canonical(readings.map(reading=>({reference:reading!.reference,digest:reading!.digest}))));
      }
      if(task.action==='review_theology')artifactId=hash(canonical({sourceId,profileVersion,revisionId,humanReviewRequired:true,flags:['pastoral_review_required','interpretive_claims_not_human_approved']}));
      if(!artifactId)continue;
      completed.push(task.id);artifacts.push({taskId:task.id,artifactId});progressed=true;
    }
    if(!progressed)break;
  }
  const rewrite=plan.tasks.find(task=>task.action==='revise_study'&&task.targetId===studyId)!;
  demand(rewrite.dependsOn.every(id=>completed.includes(id)),422,'manager_dependencies_pending','The rewrite plan needs unsupported or incomplete evidence');
  return {rounds:1,stalls:0,completed,artifacts};
}

export async function cowriterRoutes(app: FastifyInstance, database: Database, settings: ReturnType<typeof config>, runtime: CowriterRuntime = cowriterConfig) {
  const prefix = '/v1/churches/:churchId/content/:studyId/cowriter';
  async function identity(request: FastifyRequest, write = false) {
    const session = await authenticate(database, request);
    if (write) csrf(request, session, settings.appOrigin);
    const params = z.object({ churchId: uuid, studyId: uuid }).parse(request.params);
    return { ...params, userId: session.userId };
  }
  app.get(`${prefix}/status`, async request => {
    const ctx = await identity(request);
    return database.transaction(ctx.churchId, ctx.userId, async (client, member) => {
      await authorized(client, member, ctx.churchId, ctx.studyId);
      try { const configured = runtime(); return { configured: true, verified: false, deployment: configured.model }; }
      catch (error) { return { configured: false, verified: false, message: error instanceof IntegrationError ? error.message : 'Azure configuration unavailable' }; }
    });
  });
  app.post(`${prefix}/actions/preview`, async request => {
    const ctx = await identity(request, true);
    const action = actionInput.parse(request.body);
    return database.transaction(ctx.churchId, ctx.userId, async (client, member) => {
      demand(action.kind !== 'full_kjv' || action.contentId === ctx.studyId, 404, 'study_not_found', 'This action belongs to a different study.');
      if (action.kind === 'move') {
        const selected = await loadAggregate(client, ctx.churchId, ctx.studyId, 'content');
        demand(selected.slot_id === action.slotId, 404, 'study_not_found', 'This action belongs to a different study.');
      }
      return previewCowriterAction(client, member, ctx.churchId, action);
    });
  });
  app.post(`${prefix}/actions/apply`, async request => {
    const ctx = await identity(request, true);
    const action = actionInput.parse(request.body);
    return database.transaction(ctx.churchId, ctx.userId, async (client, member) => {
      demand(action.kind !== 'full_kjv' || action.contentId === ctx.studyId, 404, 'study_not_found', 'This action belongs to a different study.');
      if (action.kind === 'move') {
        const selected = await loadAggregate(client, ctx.churchId, ctx.studyId, 'content');
        demand(selected.slot_id === action.slotId, 404, 'study_not_found', 'This action belongs to a different study.');
      }
      return applyCowriterAction(client, member, ctx.churchId, action);
    });
  });
  app.post(`${prefix}/conversations`, async (request, reply) => {
    const ctx = await identity(request, true);
    z.object({}).strict().parse(request.body);
    return database.transaction(ctx.churchId, ctx.userId, async (client, member) => {
      await authorized(client, member, ctx.churchId, ctx.studyId);
      // Expired private content is scrubbed lazily on the next conversation creation.
      await client.query("UPDATE cowriter_conversations SET messages='[]',source_id=NULL,source_hash=NULL,cleared=true WHERE church_id=$1 AND actor_id=$2 AND expires_at<=now()", [ctx.churchId, ctx.userId]);
      await client.query("UPDATE cowriter_requests SET result=NULL,source_id=NULL WHERE church_id=$1 AND conversation_id IN (SELECT id FROM cowriter_conversations WHERE church_id=$1 AND cleared)", [ctx.churchId]);
      await client.query('DELETE FROM cowriter_sources WHERE church_id=$1 AND conversation_id IN (SELECT id FROM cowriter_conversations WHERE church_id=$1 AND cleared)', [ctx.churchId]);
      const id = randomUUID();
      await client.query('INSERT INTO cowriter_conversations(church_id,id,actor_id,aggregate_id,selected_date) SELECT $1,$2,$3,a.id,s.local_date FROM aggregates a JOIN slots s ON s.church_id=a.church_id AND s.id=a.slot_id WHERE a.church_id=$1 AND a.id=$4', [ctx.churchId, id, ctx.userId, ctx.studyId]);
      return reply.code(201).send({ id, profile: 'Church profile if configured; otherwise demo teaching profile', retentionDays: 7 });
    });
  });
  app.get(`${prefix}/conversations`, async request => {
    const ctx=await identity(request);
    return database.transaction(ctx.churchId,ctx.userId,async(client,member)=>{
      await authorized(client,member,ctx.churchId,ctx.studyId);
      const rows=await client.query("SELECT c.id,c.created_at,c.expires_at,coalesce(c.messages->0->>'content','New conversation') AS title FROM cowriter_conversations c JOIN aggregates a ON a.church_id=c.church_id AND a.id=c.aggregate_id JOIN slots s ON s.church_id=a.church_id AND s.id=a.slot_id WHERE c.church_id=$1 AND c.aggregate_id=$2 AND NOT c.cleared AND c.expires_at>now() AND c.selected_date=s.local_date ORDER BY c.created_at DESC",[ctx.churchId,ctx.studyId]);
      return {items:rows.rows};
    });
  });
  app.get(`${prefix}/conversations/:conversationId`, async request => {
    const ctx=await identity(request);const id=uuid.parse((request.params as {conversationId:string}).conversationId);
    return database.transaction(ctx.churchId,ctx.userId,async(client,member)=>{
      await authorized(client,member,ctx.churchId,ctx.studyId);const conv=await conversation(client,ctx.churchId,id,ctx.studyId);const reviewed=await source(client,ctx.churchId,conv);
      return {id:conv.id,messages:conv.messages,sourceText:reviewed?.text??'',sourceConfirmed:!!reviewed,expiresAt:conv.expires_at};
    });
  });
  app.delete(`${prefix}/conversations/:conversationId`, async request => {
    const ctx = await identity(request, true);
    const id = uuid.parse((request.params as { conversationId: string }).conversationId);
    return database.transaction(ctx.churchId, ctx.userId, async (client, member) => {
      await authorized(client, member, ctx.churchId, ctx.studyId);
      await conversation(client, ctx.churchId, id, ctx.studyId);
      demand(!(await client.query("SELECT 1 FROM cowriter_requests WHERE church_id=$1 AND conversation_id=$2 AND status='running'", [ctx.churchId, id])).rowCount, 409, 'request_running', 'Wait for the current request before clearing');
      await client.query("UPDATE cowriter_conversations SET cleared=true,messages='[]',source_id=NULL,source_hash=NULL WHERE church_id=$1 AND id=$2", [ctx.churchId, id]);
      await client.query('UPDATE cowriter_requests SET result=NULL,source_id=NULL WHERE church_id=$1 AND conversation_id=$2', [ctx.churchId, id]);
      await client.query('DELETE FROM cowriter_sources WHERE church_id=$1 AND conversation_id=$2', [ctx.churchId, id]);
      return { cleared: true };
    });
  });
  app.post(`${prefix}/sources`, { bodyLimit: 7_000_000 }, async request => {
    const ctx = await identity(request, true);
    const input = z.object({ conversationId: uuid, text: z.string().min(1).max(6*1024*1024), confirmed: z.literal(true), rightsConfirmed: z.literal(true), filename: z.string().max(200).optional() }).strict().parse(request.body);
    demand(!input.filename || /\.(?:txt|docx|pdf)$/i.test(input.filename), 422, 'unsupported_file', 'Attach a Word document or PDF');
    const text = transcriptText(input.text);
    return database.transaction(ctx.churchId, ctx.userId, async (client, member) => {
      await authorized(client, member, ctx.churchId, ctx.studyId);
      const conv = await conversation(client, ctx.churchId, input.conversationId, ctx.studyId);
      demand(!(await client.query("SELECT 1 FROM cowriter_requests WHERE church_id=$1 AND conversation_id=$2 AND status='running'", [ctx.churchId, conv.id])).rowCount, 409, 'request_running', 'Wait before changing sources');
      const id = randomUUID(); const digest = hash(text);
      await client.query('INSERT INTO cowriter_sources(church_id,id,conversation_id,actor_id,text,sha256) VALUES($1,$2,$3,$4,$5,$6)', [ctx.churchId, id, conv.id, ctx.userId, text, digest]);
      await client.query("UPDATE cowriter_conversations SET source_id=$3,source_hash=$4,messages='[]' WHERE church_id=$1 AND id=$2", [ctx.churchId, conv.id, id, digest]);
      return { id, reviewed: true, sha256: digest };
    });
  });
  app.post(`${prefix}/messages`, async (request, reply) => {
    const ctx = await identity(request, true); const input = messageSchema.parse(request.body);
    const requestKey = z.string().min(8).max(200).parse(request.headers['idempotency-key']);
    const requestHash = hash(canonical(input));
    const config = runtime();
    const managerEnabled=process.env.STUDY_COWRITER_MANAGER_ENABLED==='true'&&input.kind==='draft';
    const reservation=managerEnabled?26700:13500;
    const reserved = await database.transaction(ctx.churchId, ctx.userId, async (client, member) => {
      const study = await authorized(client, member, ctx.churchId, ctx.studyId, input.kind === 'draft'||input.savedStudyEdit===true);
      const conv = await conversation(client, ctx.churchId, input.conversationId, ctx.studyId);
      const previous = (await client.query('SELECT * FROM cowriter_requests WHERE church_id=$1 AND actor_id=$2 AND request_key=$3', [ctx.churchId, ctx.userId, requestKey])).rows[0] as StoredRequest | undefined;
      if (previous) { demand(previous.request_hash === requestHash, 409, 'idempotency_conflict', 'That request key was used with different input'); return { previous }; }
      demand(study.head_revision_id === input.baseRevisionId, 409, 'base_revision_changed', 'Save or reload the current draft before requesting assistance');
      let reviewed = await source(client, ctx.churchId, conv);
      const selectedPayload = (await client.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2', [ctx.churchId, study.head_revision_id])).rows[0]?.payload as Record<string, unknown> | undefined;
      if (!reviewed && input.kind === 'draft' && selectedPayload) {
        const text = existingStudySource(selectedPayload);
        if (String(selectedPayload.body ?? '').trim()||Array.isArray(selectedPayload.references)&&selectedPayload.references.some(reference=>typeof reference==='string'&&!!resolveKjv(reference))) {
          const id = randomUUID(), sha256 = hash(text);
          await client.query('INSERT INTO cowriter_sources(church_id,id,conversation_id,actor_id,text,sha256) VALUES($1,$2,$3,$4,$5,$6)', [ctx.churchId, id, conv.id, ctx.userId, text, sha256]);
          await client.query('UPDATE cowriter_conversations SET source_id=$3,source_hash=$4 WHERE church_id=$1 AND id=$2', [ctx.churchId, conv.id, id, sha256]);
          reviewed = { id, text, sha256 };
        }
      }
      demand(input.kind === 'chat' || reviewed, 422, 'source_required', 'Which Scripture passage or reviewed notes should ground this section? Add a reference to the study or confirm source text, then send your request again.');
      const dates = (await client.query("SELECT s.local_date::text AS date FROM slots s JOIN slots selected ON selected.church_id=s.church_id AND selected.series_id=s.series_id WHERE s.church_id=$1 AND selected.id=$2 AND s.local_date BETWEEN greatest(date_trunc('month',selected.local_date)::date,selected.local_date-extract(dow FROM selected.local_date)::int) AND least((date_trunc('month',selected.local_date)+interval '1 month - 1 day')::date,selected.local_date+(6-extract(dow FROM selected.local_date)::int)) AND s.deleted_at IS NULL AND s.withdrawn_at IS NULL ORDER BY s.local_date", [ctx.churchId, study.slot_id])).rows.map(row => row.date as string);
      const day = (await client.query('SELECT local_date::text AS date FROM slots WHERE church_id=$1 AND id=$2', [ctx.churchId, study.slot_id])).rows[0].date;
      const currentRevision = selectedPayload;
      await client.query("INSERT INTO provider_budgets(church_id,monthly_limit,period,profile,profile_version) VALUES($1,200000,to_char(now() AT TIME ZONE 'UTC','YYYY-MM'),$2,'demo-collaborator-v1') ON CONFLICT DO NOTHING", [ctx.churchId, demoProfile]);
      const budget = (await client.query('SELECT * FROM provider_budgets WHERE church_id=$1 FOR UPDATE', [ctx.churchId])).rows[0];
      const profile = budget.rights_confirmed ? budget.profile : demoProfile;
      const profileVersion = `${budget.rights_confirmed ? budget.profile_version : 'demo-collaborator-v1'}:${hash(profile)}`;
      const history = conv.messages.slice(-8).map(message=>({...message,content:message.content.slice(0,1000)}));
      demand(history.length <= 16, 422, 'conversation_limit', 'Start a new conversation to keep context and cost bounded');
      const reading = currentRevision?.scriptureReading as { reference?: unknown; verses?: unknown } | undefined;
      const bodyText = String(currentRevision?.body ?? '');
      const selectedBlock=input.selectedBlockId&&Array.isArray(currentRevision?.blocks)?currentRevision.blocks.find((item:{id:string})=>item.id===input.selectedBlockId):null;
      demand(!input.selectedBlockId||selectedBlock,422,'block_unavailable','Select a saved study section before asking for a section edit');
      const videoAllowed=videoFeatureEnabled()&&input.kind!=='weekly'&&!input.savedStudyEdit;
      const unresolvedUrl=videoAllowed&&conv.messages.at(-1)?.content.startsWith('Should each YouTube video')&&requestedVideoRole(input.task)?conv.messages.at(-2)?.content:null;
      const registrationTask=unresolvedUrl?`${input.task}\n${unresolvedUrl}`:input.task;
      const hasVideoUrl=videoAllowed&&extractYoutubeUrls(registrationTask).length>0;
      const videoRequest=videoAllowed&&(selectedBlock?.type==='video_segment'||mentionsVideo(input.task)||hasVideoUrl);
      let videoReply:string|null=null;
      let videoSources=videoRequest?await listVideoSources(client,ctx.churchId,member,ctx.studyId):[];
      if(hasVideoUrl){
        const registration=await collectVideoSources(client,member,ctx.churchId,{task:registrationTask,ids:videoSources.map(item=>item.id),studyId:ctx.studyId,maxSources:8});
        if(registration.clarification)videoReply=registration.clarification;
        else{
          videoSources=await listVideoSources(client,ctx.churchId,member,ctx.studyId);
          const linked = new Set(extractYoutubeUrls(registrationTask).map(normalizeYoutubeUrl));
          videoSources = videoSources.filter(source => linked.has(source.videoId));
          if (videoSources.some(source => !source.analysis && source.status === 'validating')) {
            videoReply = 'I found the YouTube source. Open Sources to follow the playback check and start analysis when the video is ready.';
          } else if (!videoSources.length) {
            videoReply = 'Open Sources and attach the recording to this study before requesting clips.';
          }
        }
      }
      videoReply ??= videoClipAvailability(registrationTask, videoSources);
      const context = { selectedBlock:selectedBlock?{...selectedBlock,text:String(selectedBlock.text).slice(0,2000)}:null,audience:String(currentRevision?.audience??'Full Congregation'), profile, profileVersion, selectedDate: day, selectedStudy: { id: study.id, revisionId: study.head_revision_id, status: study.status, date: day, title: String(currentRevision?.title ?? '').slice(0,300), references: currentRevision?.references ?? [], bodyExcerpt: bodyText.slice(0,1800), bodyTruncated: bodyText.length > 1800, scriptureReading: reading ? { reference: reading.reference, verseCount: Array.isArray(reading.verses) ? reading.verses.length : 0 } : null }, selectedDates: dates, reviewedTranscript: reviewed?.text.slice(0,4000) ?? null, sourceId: reviewed?.id ?? null };
      const contextLimit=input.kind==='draft'?10_000:12_000;
      const contextBytes=()=>Buffer.byteLength(JSON.stringify({context,history,task:input.task}))+1800;
      while(history.length>2&&contextBytes()>contextLimit)history.shift();
      if(contextBytes()>contextLimit&&context.reviewedTranscript)context.reviewedTranscript=context.reviewedTranscript.slice(0,2000);
      if(contextBytes()>contextLimit){context.selectedStudy.bodyExcerpt=context.selectedStudy.bodyExcerpt.slice(0,600);context.selectedStudy.bodyTruncated=true;}
      if(contextBytes()>contextLimit&&context.selectedBlock)context.selectedBlock.text=context.selectedBlock.text.slice(0,800);
      demand(contextBytes()<=contextLimit,422,'input_limit','The selected source and teaching profile exceed the available context. Choose a shorter source excerpt; your message has been retained.');
      demand((await client.query('SELECT reserve_cowriter_allowance() AS allowed')).rows[0].allowed, 429, 'daily_limit', 'Demo request allowance reached (30 per church / 100 total per UTC day)');
      // The allowance function may reconcile an interrupted prior request.
      Object.assign(budget, (await client.query('SELECT * FROM provider_budgets WHERE church_id=$1 FOR UPDATE', [ctx.churchId])).rows[0]);
      const period = (await client.query("SELECT to_char(now() AT TIME ZONE 'UTC','YYYY-MM') AS period")).rows[0].period;
      demand(budget.period === period || budget.reserved_tokens === 0, 409, 'budget_rollover', 'Prior reservations must be reconciled before budget rollover');
      if (budget.period !== period) budget.charged_tokens = 0;
      demand(budget.charged_tokens + budget.reserved_tokens + reservation <= Math.min(budget.monthly_limit, 200000), 422, 'budget_exceeded', 'Monthly co-writer token allowance exhausted');
      await client.query('UPDATE provider_budgets SET period=$2,charged_tokens=$3,reserved_tokens=reserved_tokens+$4 WHERE church_id=$1', [ctx.churchId, period, budget.charged_tokens,reservation]);
      const id = randomUUID();
      await client.query("INSERT INTO cowriter_requests(church_id,id,conversation_id,actor_id,request_key,request_hash,kind,status,base_revision_id,source_id,source_hash,profile_version,budget_period,reservation) VALUES($1,$2,$3,$4,$5,$6,$7,'running',$8,$9,$10,$11,$12,$13)", [ctx.churchId, id, conv.id, ctx.userId, requestKey, requestHash, input.kind, input.baseRevisionId, reviewed?.id ?? null, reviewed?.sha256 ?? null, profileVersion, period,reservation]);
      if(input.selectedBlockId)await client.query('UPDATE cowriter_requests SET selected_block_id=$3 WHERE church_id=$1 AND id=$2',[ctx.churchId,id,input.selectedBlockId]);
      return { id, period, context, history, reviewed, profile, profileVersion,reservation,videoRequest,videoSources,videoReply,videoTask:unresolvedUrl ? unresolvedUrl : input.task,videoContent:videoRequest||input.savedStudyEdit?contentPayloadSchema.parse(selectedPayload):undefined };
    });
    if (reserved.previous) return reply.send(view(reserved.previous));
    const adapter = new CowriterAdapter(config);
    let result: unknown; let charged = reserved.reservation; let error: string | null = null;let managerPlan:ProposedManagerPlan|null=null;let managerLedger:ManagerLedger={rounds:0,stalls:0,completed:[]};
    try {
      if (input.savedStudyEdit) {
        const response = await proposeSavedStudyEdit(config, {
          task:input.task,study:reserved.videoContent!,date:reserved.context!.selectedDate,profile:reserved.profile!,
          selectedBlockId:input.selectedBlockId,reviewedNotes:reserved.reviewed?.text,history:reserved.history!,
        });
        result=response;charged=response.usage.inputTokens+response.usage.outputTokens;
        demand(charged<=reserved.reservation,502,'usage_exceeded','Study edit usage exceeded its reservation.');
      } else if (reserved.videoRequest) {
        if(reserved.videoReply||!reserved.videoSources?.length){
          result={text:reserved.videoReply??'Add the video through Sources first. I can suggest clips once its analysis is ready.',usage:{inputTokens:0,outputTokens:0}};charged=0;
        }else{
          const response=await planVideoEdit(config,{task:reserved.videoTask!,content:reserved.videoContent!,selectedBlockId:reserved.context!.selectedBlock?.type==='video_segment'?input.selectedBlockId:undefined,sources:reserved.videoSources,profile:reserved.profile!,date:reserved.context!.selectedDate,history:reserved.history!});
          result=response;charged=response.usage.inputTokens+response.usage.outputTokens;
          demand(charged<=reserved.reservation,502,'usage_exceeded','Video proposal usage exceeded its conservative reservation.');
        }
      } else if (input.kind === 'draft') {
        if(managerEnabled){
          demand(reserved.reviewed,422,'source_required','A reviewed source is required for a managed rewrite');
          const planned=await new CowriterManagerPlanner(config).plan({request:input.task,history:reserved.history!.slice(-8).map(message=>({role:message.role==='assistant'?'assistant':'user',text:message.content.slice(0,1000)})),scope:{selectedStudyId:ctx.studyId,seriesId:null,allowedStudyIds:[ctx.studyId],allowedSourceIds:[reserved.reviewed.id],allowedDates:[reserved.context!.selectedDate],explicitPublishIntent:false},selectedStudies:[{id:ctx.studyId,date:reserved.context!.selectedDate,title:reserved.context!.selectedStudy.title}],teachingProfile:reserved.profile!.slice(0,4000)});
          managerPlan=planned.plan;
          managerLedger=selectedRewriteLedger(managerPlan,ctx.studyId,input.baseRevisionId,reserved.reviewed.id,reserved.reviewed.text,reserved.profileVersion!);
          charged=planned.usage.inputTokens+planned.usage.outputTokens+13500;
        }
        const editingContext={selectedStudyId:ctx.studyId,selectedDate:reserved.context!.selectedDate,audience:reserved.context!.audience,selectedBlock:reserved.context!.selectedBlock,conversation:reserved.history!.slice(-4).map(message=>({...message,content:message.content.slice(0,350)})),scope:reserved.context!.selectedBlock?'Revise only the selected section. Return its revised text in body for human review.':'Revise the current saved study for human review. Do not create another study.'};
        const aiInput: AIRequest = { workflow:reserved.context!.selectedBlock?'block_edit':'study_draft',explicitAction:true,task:input.task,baseRevisionId:input.baseRevisionId,profile:reserved.profile!,profileVersion:reserved.profileVersion!,...(reserved.context!.selectedBlock?{selectedField:'body' as const}:{}),planContextRevisionId:input.baseRevisionId,planContextContent:JSON.stringify(editingContext),sources:[{revisionId:reserved.reviewed!.id,spans:[{id:'transcript',text:reserved.reviewed!.text.slice(0,4000)}]}],budget:{reservedInputTokens:12000,reservedOutputTokens:1500}};
        const proposal = await adapter.propose(aiInput); result = { proposal, text: 'Draft proposal ready for review. Your study has not changed.', usage: proposal.provenance.usage };
        charged = proposal.provenance.usage.inputTokens + proposal.provenance.usage.outputTokens+(managerEnabled?charged-13500:0);
      } else {
        const response = await adapter.chat({ task: input.kind === 'weekly' ? `${input.task}\nCreate a read-only outline for exactly these dates: ${reserved.context!.selectedDates.join(', ')}. Do not claim any draft was saved.` : input.task, context: reserved.context, history: reserved.history! });
        result = response; charged = response.usage.inputTokens + response.usage.outputTokens;
      }
      await database.transaction(ctx.churchId, ctx.userId, async (client, member) => {
        await authorized(client, member, ctx.churchId, ctx.studyId, input.kind === 'draft'||input.savedStudyEdit===true);
        const conv = await conversation(client, ctx.churchId, input.conversationId, ctx.studyId);
        demand(conv.source_id === (reserved.reviewed?.id ?? null), 409, 'source_changed', 'Source changed during generation');
        await source(client, ctx.churchId, conv);
        const message = result as {text:string;proposal?:AIProposal;videoProposal?:VideoProposal;studyEdit?:StudyEdit};
        if(input.kind==='draft'||message.videoProposal||message.studyEdit)demand((await loadAggregate(client,ctx.churchId,ctx.studyId)).head_revision_id===input.baseRevisionId,409,'base_revision_changed','Draft changed during generation. Request a fresh proposal.');
        const conversationReply=message.text+(message.proposal?'\nProposed changes (not yet applied):\n'+message.proposal.fields.map(field=>`${field.path}: ${field.suggestion.slice(0,500)}`).join('\n'):'');
        await client.query('UPDATE cowriter_conversations SET messages=$3 WHERE church_id=$1 AND id=$2', [ctx.churchId, conv.id, JSON.stringify([...conv.messages, { role: 'user', content: input.task }, { role: 'assistant', content: conversationReply }])]);
      });
    } catch (failure) { result = null; error = failure instanceof IntegrationError || (failure instanceof Error && 'statusCode' in failure) ? (failure as Error).message : 'Co-writer request failed. No automatic retry was performed.'; }
    // Cleanup still reconciles reservations if membership was revoked during inference.
    const client = await database.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query("SELECT set_config('app.church_id',$1,true),set_config('app.user_id',$2,true)", [ctx.churchId, ctx.userId]);
      const finished = await client.query("UPDATE cowriter_requests SET status=$3,result=$4,error_message=$5,charged_tokens=$6,manager_plan=$7::jsonb,manager_ledger=$8::jsonb,finished_at=now() WHERE church_id=$1 AND id=$2 AND status='running' RETURNING *", [ctx.churchId, reserved.id, error ? 'submission_unknown' : 'completed', JSON.stringify(result), error, charged,managerPlan?JSON.stringify(managerPlan):null,JSON.stringify(managerLedger)]);
      if (finished.rowCount) await client.query('UPDATE provider_budgets SET reserved_tokens=reserved_tokens-$3,charged_tokens=charged_tokens+$4 WHERE church_id=$1 AND period=$2 AND reserved_tokens>=$3', [ctx.churchId, reserved.period,reserved.reservation,charged]);
      await client.query('COMMIT');
      demand(finished.rowCount, 409, 'request_expired', 'Request expired; inspect its status before retrying');
      // Do not return private output after membership loss.
      await database.transaction(ctx.churchId, ctx.userId, async (db, member) => { await authorized(db, member, ctx.churchId, ctx.studyId); });
      return reply.send(view(finished.rows[0]));
    } catch (failure) { await client.query('ROLLBACK'); throw failure; } finally { client.release(); }
  });
  app.get(`${prefix}/requests/:requestId`, async request => {
    const ctx = await identity(request); const id = uuid.parse((request.params as { requestId: string }).requestId);
    return database.transaction(ctx.churchId, ctx.userId, async (client, member) => {
      await authorized(client, member, ctx.churchId, ctx.studyId);
      const row = (await client.query('SELECT r.* FROM cowriter_requests r JOIN cowriter_conversations c ON c.church_id=r.church_id AND c.id=r.conversation_id WHERE r.church_id=$1 AND r.id=$2 AND c.aggregate_id=$3 AND NOT c.cleared AND c.expires_at>now()', [ctx.churchId, id, ctx.studyId])).rows[0];
      demand(row, 404, 'not_found', 'Request unavailable'); return view(row);
    });
  });
  app.post(`${prefix}/requests/:requestId/adopt`, async (request, reply) => {
    const ctx = await identity(request, true); const id = uuid.parse((request.params as { requestId: string }).requestId);
    const selection = z.object({ confirmedReplacement: z.literal(true), fields: z.array(z.enum(studyFields)).min(1).optional() }).strict().parse(request.body);
    return database.transaction(ctx.churchId, ctx.userId, async (client, member) => {
      await authorized(client, member, ctx.churchId, ctx.studyId, true);
      const row = (await client.query('SELECT * FROM cowriter_requests WHERE church_id=$1 AND id=$2 FOR UPDATE', [ctx.churchId, id])).rows[0] as StoredRequest;
      demand(row?.status === 'completed', 409, 'proposal_unavailable', 'A completed, unadopted proposal is required');
      const conv = await conversation(client, ctx.churchId, (await client.query('SELECT conversation_id FROM cowriter_requests WHERE church_id=$1 AND id=$2', [ctx.churchId, id])).rows[0].conversation_id, ctx.studyId);
      const result = row.result as { proposal?: AIProposal; videoProposal?:VideoProposal; studyEdit?:StudyEdit };
      if(result?.studyEdit){
        demand(!selection.fields,422,'study_edit_scope','Confirm the proposed study changes together.');
        const reviewed = await source(client,ctx.churchId,conv);
        demand((reviewed?.id??null)===row.source_id && (reviewed?.sha256??null)===row.source_hash,409,'source_changed','Study notes changed. Request a new proposal.');
        const budget=(await client.query('SELECT * FROM provider_budgets WHERE church_id=$1 FOR SHARE',[ctx.churchId])).rows[0];
        demand(`${budget.rights_confirmed?budget.profile_version:'demo-collaborator-v1'}:${hash(budget.rights_confirmed?budget.profile:demoProfile)}`===row.profile_version,409,'profile_changed','Teaching profile changed. Request a new proposal.');
        const aggregate=await lockAggregate(client,ctx.churchId,ctx.studyId,'content');matchVersion(aggregate,request.headers['if-match']);
        demand(aggregate.head_revision_id===row.base_revision_id,409,'base_revision_changed','Draft changed. Request a new proposal.');
        const revision=(await client.query('SELECT payload,source_snapshot FROM revisions WHERE church_id=$1 AND id=$2',[ctx.churchId,row.base_revision_id])).rows[0];
        const changed=applyStudyEdit(contentPayloadSchema.parse(revision.payload),result.studyEdit,row.selected_block_id??undefined);
        const updated=await saveRevision(client,aggregate,member,{baseRevisionId:row.base_revision_id,payload:changed,sourceSnapshot:revision.source_snapshot,preserveReferences:true});
        await client.query("UPDATE cowriter_requests SET status='adopted' WHERE church_id=$1 AND id=$2",[ctx.churchId,id]);
        await audit(client,ctx.churchId,ctx.userId,'cowriter.study_edit_adopted',ctx.studyId,{requestId:id,revisionId:updated.headRevisionId});
        reply.header('ETag',updated.etag);return updated;
      }
      if(result?.videoProposal){
        demand(videoFeatureEnabled(),503,'video_disabled','Video editing is currently unavailable.');
        demand(!selection.fields,422,'video_proposal_scope','Confirm the proposed video change.');
        const budget=(await client.query('SELECT * FROM provider_budgets WHERE church_id=$1 FOR SHARE',[ctx.churchId])).rows[0];
        demand(`${budget.rights_confirmed?budget.profile_version:'demo-collaborator-v1'}:${hash(budget.rights_confirmed?budget.profile:demoProfile)}`===row.profile_version,409,'profile_changed','Teaching profile changed; request a fresh proposal.');
        const aggregate=await lockAggregate(client,ctx.churchId,ctx.studyId,'content');matchVersion(aggregate,request.headers['if-match']);
        demand(aggregate.head_revision_id===row.base_revision_id,409,'base_revision_changed','Draft changed; request a fresh proposal.');
        const revision=(await client.query('SELECT payload,source_snapshot FROM revisions WHERE church_id=$1 AND id=$2',[ctx.churchId,row.base_revision_id])).rows[0];
        const changed=await applyVideoEdit(client,member,ctx.churchId,ctx.studyId,contentPayloadSchema.parse(revision.payload),result.videoProposal);
        const updated=changed.role?await aggregateDto(client,aggregate):await saveRevision(client,aggregate,member,{baseRevisionId:row.base_revision_id,payload:changed.content,sourceSnapshot:revision.source_snapshot});
        await client.query("UPDATE cowriter_requests SET status='adopted' WHERE church_id=$1 AND id=$2",[ctx.churchId,id]);
        await audit(client,ctx.churchId,ctx.userId,'cowriter.video_proposal_adopted',ctx.studyId,{requestId:id,revisionId:updated.headRevisionId,action:result.videoProposal.command.action});
        reply.header('ETag',updated.etag);return updated;
      }
      const reviewed = await source(client, ctx.churchId, conv);
      demand(reviewed && reviewed.id === row.source_id && reviewed.sha256 === row.source_hash, 409, 'source_changed', 'Reviewed source or saved study changed; generate a fresh proposal');
      demand(result?.proposal?.workflow === 'study_draft'||!!row.selected_block_id&&result?.proposal?.workflow==='block_edit', 422, 'proposal_required', 'Only a structured study proposal can be adopted');
      const budget = (await client.query('SELECT * FROM provider_budgets WHERE church_id=$1 FOR SHARE', [ctx.churchId])).rows[0];
      demand(`${budget.rights_confirmed ? budget.profile_version : 'demo-collaborator-v1'}:${hash(budget.rights_confirmed ? budget.profile : demoProfile)}` === row.profile_version, 409, 'profile_changed', 'Teaching profile changed; request a fresh proposal');
      const aggregate = await lockAggregate(client, ctx.churchId, ctx.studyId, 'content'); matchVersion(aggregate, request.headers['if-match']);
      demand(aggregate.head_revision_id === row.base_revision_id, 409, 'base_revision_changed', 'Draft changed; request a fresh proposal');
      const payload = structuredClone((await client.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2', [ctx.churchId, aggregate.head_revision_id])).rows[0].payload);
      if (selection.fields) demand(selection.fields.every(path => result.proposal!.fields.some(field => field.path === path)), 422, 'field_unavailable', 'Select only fields included in this proposal');
      for (const field of result.proposal.fields) if (!selection.fields || selection.fields.includes(field.path as typeof studyFields[number])) payload[field.path === 'smsPreview' ? 'outboundPreview' : field.path] = field.suggestion;
      const selectedBlockId=(row as StoredRequest & {selected_block_id?:string}).selected_block_id;
      if(selectedBlockId){
        const original=(await client.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2',[ctx.churchId,row.base_revision_id])).rows[0].payload;
        const suggestion=result.proposal.fields.find(field=>field.path==='body'&&(!selection.fields||selection.fields.includes('body')));
        demand(suggestion,422,'block_proposal_required','Select the proposed section content before applying this edit');
        demand(Array.isArray(original.blocks)&&original.blocks.some((block:{id:string})=>block.id===selectedBlockId),409,'block_unavailable','The selected section changed. Request a fresh proposal.');
        Object.assign(payload,original,{blocks:original.blocks.map((block:{id:string})=>block.id===selectedBlockId?{...block,text:suggestion.suggestion}:block)});
      }
      const updated = await saveRevision(client, aggregate, member, { baseRevisionId: row.base_revision_id, payload });
      let ledger=managerLedgerSchema.parse(row.manager_ledger);
      if(row.manager_plan){
        const task=row.manager_plan.tasks.find(item=>item.action==='revise_study'&&item.targetId===ctx.studyId);
        demand(task&&task.dependsOn.every(dependency=>ledger.completed.includes(dependency)),409,'manager_dependencies_pending','The managed rewrite evidence is incomplete');
        if(!ledger.completed.includes(task.id))ledger=managerLedgerSchema.parse({...ledger,completed:[...ledger.completed,task.id],artifacts:[...(ledger.artifacts??[]),{taskId:task.id,artifactId:updated.headRevisionId}]});
      }
      await client.query("UPDATE cowriter_requests SET status='adopted',manager_ledger=$3::jsonb WHERE church_id=$1 AND id=$2", [ctx.churchId, id,JSON.stringify(ledger)]);
      await audit(client, ctx.churchId, ctx.userId, 'cowriter.proposal_adopted', ctx.studyId, { requestId: id, revisionId: updated.headRevisionId, sourceId: row.source_id, sourceHash: row.source_hash });
      reply.header('ETag', updated.etag); return updated;
    });
  });
}
