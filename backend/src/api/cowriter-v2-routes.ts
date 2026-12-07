import { randomUUID } from 'node:crypto';
import { PassThrough, Readable } from 'node:stream';
import { setTimeout } from 'node:timers/promises';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { maxThreadTurns, sourceInput, turnInput, type TurnInput, type TurnResult } from '../../contracts/cowriter-v2.js';
import { authenticate, csrf } from '../auth/routes.js';
import type { config } from '../infrastructure/config.js';
import { requireCapability, type Database, type Membership } from '../infrastructure/database.js';
import { conversationalModel } from '../integrations/cowriter-v2.js';
import { demoProfile, transcriptText } from '../integrations/cowriter.js';
import { fetchSource, parseTranscript } from '../integrations/ingestion.js';
import { capabilityMenu, runCapability, scopedStudies, type StoredArtifact } from '../modules/cowriter-v2-capabilities.js';
import { converse, recovery, type DecisionModel, type ReadStep } from '../modules/cowriter-v2-orchestrator.js';
import { lockAggregate, requireEditor } from '../modules/editorial.js';
import type { StudyContent } from '../modules/cowriter-video-evidence.js';
import { conversationalSections, replaceConversationalSection } from '../modules/cowriter-v2-revision.js';
import { saveRevision } from '../modules/save-revision.js';
import { queueStudyImage } from '../modules/study-image-queue.js';
import { createBlankDrafts } from '../modules/cowriter-v2-blank.js';
import { bindVideoSourceToStudy } from '../modules/video-sources.js';
import { lockStudy } from '../modules/study-lifecycle.js';
import { submitStudyForReview } from '../modules/study-review-request.js';
import { publishApprovedStudy, scheduleApprovedStudy } from '../modules/study-publish.js';
import { checkConversationDate } from '../modules/cowriter-v2-calendar.js';
import { assignGroupStudy, manageableGroups } from '../modules/study-group-assignment.js';
import { batchStatus, queueBatch, type BatchSource } from '../modules/cowriter-v2-batch.js';
import { cancelWorkflow, retryWorkflow, workflowPermission, workflowRun, type WorkflowRuntime } from '../modules/study-workflows.js';
import { studyWorkflowConfig } from '../integrations/workflow-runtime.js';
import { sourceReferences } from '../integrations/study-workflow.js';
import { resolveKjv } from '../integrations/kjv.js';
import { nativeSourceInput, nativeSourcesEnabled, reviewedSermons, storedNativeSource, resolveNativeSource, type ConversationClip, type NativeSource, type NativeVersion } from '../modules/cowriter-v2-native-sources.js';
import { relevantExcerpts } from '../modules/cowriter-v2-source-retrieval.js';
import { audioSourceInput, audioStatus, conversationTranscriber, inspectPcmWav, type AudioSource, type ConversationTranscriber } from '../modules/cowriter-v2-audio.js';
import { imageAvailable, imageSourceInput, imageStatus, normalizeImage, visionEnabled, visualDerivativesEnabled, visualLocation, type ImageSource } from '../modules/cowriter-v2-images.js';
import { conversationOcrEndpoint, readScannedPage } from '../integrations/cowriter-ocr.js';
import { canonical, hash } from '../modules/revisions.js';
import { intelligenceTaskWorker, queueIntelligenceTask, type TaskKey } from '../modules/intelligence-tasks.js';
import { applyCowriterAction } from './cowriter-actions.js';
import { ApiError, demand } from './errors.js';

const prefix = '/v1/churches/:churchId/cowriter-v2';
const uuid = z.uuid();
const cursor = z.coerce.number().int().min(0).max(2147483647);
const identity = 'church_id=$1 AND actor_id=$2';
const inThread = identity + ' AND thread_id=$3';
const reservation = 82_000;
const regenAvailable = (turn?: Turn) => turn?.state === 'completed' && turn.result?.visible.status === 'succeeded'
  && turn.result.visible.effectState === 'none' && !turn.result.artifact;
const periodSql = "to_char(now() AT TIME ZONE 'UTC','YYYY-MM')";
const websiteHosts = () => process.env.STUDY_COWRITER_V2_WEBSITE_ENABLED === 'true'
  ? (process.env.SOURCE_ALLOWED_HOSTS ?? '').split(',').map(item => item.trim().toLowerCase()).filter(Boolean) : [];
type ScopeKey = [churchId: string, actorId: string, threadId: string];
type ImageVersion = { id: string; version: string };
type TurnMemory = { version: 1; throughOrdinal: number; turnIds: string[] };
type StoredResult = { memory?: TurnMemory; visible: TurnResult; artifact?: StoredArtifact; studyIds: string[]; studyFocus?: string; domains?: string[]; resumeReads?: ReadStep[]; groupIds?: string[]; nativeVersions?: NativeVersion[]; imageVersions?: ImageVersion[] };
type Manifest = z.infer<typeof sourceInput> | NativeSource | ImageSource | AudioSource;
type Turn = { id: string; input: TurnInput; ordinal: number; input_hash: string; state: string; result: StoredResult | null; created_at: Date };

async function applySectionRevision(client: PoolClient, scope: ScopeKey, member: Membership,
  action: Extract<NonNullable<StoredArtifact['action']>, { kind: 'revision' | 'structural_revision' }>) {
  const aggregate = await lockAggregate(client, scope[0], action.contentId, 'content');
  await requireEditor(client, aggregate, member);
  demand(aggregate.head_revision_id === action.baseRevisionId
    && ['draft', 'changes_requested'].includes(aggregate.status) && !aggregate.live_publication_id,
  409, 'stale_revision', 'The study has changed. Ask for a fresh preview.');
  const current = (await client.query('SELECT payload,source_snapshot FROM revisions WHERE church_id=$1 AND id=$2', [scope[0], action.baseRevisionId])).rows[0];
  const payload = action.kind === 'structural_revision' ? structuredClone(action.payload) : replaceConversationalSection(current.payload as StudyContent, action);
  if (action.kind === 'structural_revision') for (const sourceId of action.videoBindings ?? []) {
    const bound = await bindVideoSourceToStudy(client, scope[0], member, sourceId, action.contentId);
    for (const block of payload.blocks ?? []) {
      const video = block.video;
      if (video?.sourceId !== sourceId) continue;
      demand(bound.analysis?.candidates.some(candidate => candidate.id === video.candidateId
        && candidate.startSeconds === video.startSeconds && candidate.endSeconds === video.endSeconds),
      409, 'source_changed', 'The video analysis changed. Ask me for a fresh placement proposal.');
      video.sourceId = bound.id;
    }
  }
  const saved = await saveRevision(client, aggregate, member, { baseRevisionId: action.baseRevisionId, payload,
    sourceSnapshot: Array.isArray(current.source_snapshot) ? current.source_snapshot : undefined });
  return { revisionId: saved.headRevisionId };
}

async function lockThread(client: PoolClient, scope: ScopeKey) {
  const row = (await client.query(`SELECT id FROM cowriter_v2_threads WHERE ${identity} AND id=$3 AND expires_at>now() FOR UPDATE`, scope)).rows[0];
  demand(row, 404, 'thread_unavailable', 'This conversation is unavailable.');
}
async function addEvent(client: PoolClient, scope: ScopeKey, id: string, state: string) {
  await client.query(`INSERT INTO cowriter_v2_events(church_id,actor_id,thread_id,turn_id,cursor,state)
    SELECT $1,$2,$3,$4,coalesce(max(cursor),0)+1,$5 FROM cowriter_v2_events WHERE ${inThread}`, [...scope, id, state]);
}
async function interruptOldTurn(client: PoolClient, scope: ScopeKey) {
  const stale = (await client.query<{ id: string }>(`UPDATE cowriter_v2_turns SET state='interrupted',result=NULL
    WHERE ${inThread} AND state='running' AND ((created_at<now()-interval '90 seconds' AND NOT EXISTS
      (SELECT 1 FROM intelligence_tasks i WHERE (i.church_id,i.actor_id,i.thread_id,i.id)=(cowriter_v2_turns.church_id,cowriter_v2_turns.actor_id,cowriter_v2_turns.thread_id,cowriter_v2_turns.id) AND i.state IN ('queued','running')))
      OR EXISTS (SELECT 1 FROM intelligence_tasks i WHERE (i.church_id,i.actor_id,i.thread_id,i.id)=(cowriter_v2_turns.church_id,cowriter_v2_turns.actor_id,cowriter_v2_turns.thread_id,cowriter_v2_turns.id) AND i.state='failed')) RETURNING id`, scope)).rows;
  for (const turn of stale) await addEvent(client, scope, turn.id, 'interrupted');
}
function batchEvidence(manifest: Extract<Manifest, { excerpts: unknown }>) {
  if (manifest.kind === 'audio' && audioStatus(manifest) !== 'ready') return '';
  const transcript = manifest.excerpts.map(part => manifest.kind === 'audio' ? `[${part.location}] ${part.text}` : part.text).join('\n');
  if (manifest.kind !== 'audio') return transcript;
  const canonicalReferences = sourceReferences(transcript.replace(/\bchapter\s+(\d{1,3}),?\s+verses?\s+(\d{1,3})/gi, '$1:$2'))
    .flatMap(reference => resolveKjv(reference)?.reference ?? []);
  return transcript + (canonicalReferences.length ? '\nVerified passage references: ' + canonicalReferences.join(', ') : '');
}
const nativeBatchEvidence = (source: { excerpts: { location: string; text: string }[] }) =>
  source.excerpts.slice(0, 8).map(part => `[${part.location}] ${part.text}`).join('\n');
const ocrBatchEvidence = (image: ImageSource) =>
  image.ocr?.status === 'ready' && imageAvailable(image) ? `[${visualLocation(image)}] ${image.ocr.text}` : '';
async function loadBatchSources(client: PoolClient, member: Membership, scope: ScopeKey, ids: string[]) {
  const sources = (await client.query<{ id: string; manifest: Manifest }>(
    `SELECT id,manifest FROM cowriter_v2_sources WHERE ${inThread} AND id=ANY($4::uuid[]) ORDER BY array_position($4::uuid[],id)`, [...scope, ids])).rows;
  const loaded: BatchSource[] = [];
  for (const { id, manifest } of sources) {
    if ('nativeId' in manifest) {
      const source = await storedNativeSource(client, scope[0], member, manifest);
      if (source?.status === 'ready') loaded.push({ id, name: source.name, text: nativeBatchEvidence(source) });
    } else if ('excerpts' in manifest) loaded.push({ id, name: manifest.name, text: batchEvidence(manifest) });
    else if (manifest.kind === 'image') {
      const text = ocrBatchEvidence(manifest);
      if (text) loaded.push({ id, name: manifest.name, text });
    }
  }
  return loaded;
}
async function reconcileBatches(client: PoolClient, scope: ScopeKey) {
  const { rows } = await client.query<Turn>(`SELECT * FROM cowriter_v2_turns WHERE ${inThread}
    AND result->'artifact'->'visible'->>'kind'='draft.batch.v1'
    AND result->'artifact'->'visible'->'receipt' IS NOT NULL
    AND coalesce(result->'visible'->'artifact'->'progress'->>'state','') NOT IN ('drafts_saved','canceled','erased','partially_completed')
    ORDER BY ordinal DESC LIMIT 12`, scope);
  for (const row of rows) {
    const artifact = row.result?.artifact?.visible;
    if (!row.result || artifact?.kind !== 'draft.batch.v1') continue;
    const status = await batchStatus(client, scope[0], artifact);
    if (!status?.artifact || status.artifact.kind !== 'draft.batch.v1' ||
      canonical(row.result.visible.artifact) === canonical(status.artifact)) continue;
    const ids = status.artifact.progress?.days.flatMap(day => day.contentId ? [day.contentId] : []) ?? [];
    row.result.studyIds = [...new Set([...row.result.studyIds, ...ids])];
    row.result.visible = { ...status, citations: row.result.visible.citations };
    await client.query(`UPDATE cowriter_v2_turns SET result=$5 WHERE ${inThread} AND id=$4`, [...scope, row.id, row.result]);
    await addEvent(client, scope, row.id, status.effectState === 'committed' ? 'committed' : 'batch_update');
  }
}

async function visibleImageVersions(client: PoolClient, scope: ScopeKey, ids: string[]) {
  if (!ids.length) return new Map<string, string>();
  const { rows } = await client.query<{ id: string; manifest: ImageSource }>(
    `SELECT id,manifest-'jpeg' || jsonb_build_object('jpeg',CASE WHEN manifest ? 'jpeg' THEN 'present' ELSE '' END) AS manifest
      FROM cowriter_v2_sources WHERE ${inThread} AND id=ANY($4::uuid[]) AND manifest->>'kind'='image'`, [...scope, ids]);
  return new Map(rows.filter(row => imageAvailable(row.manifest)).map(row => [row.id, row.manifest.version]));
}

async function visibleTurns(client: PoolClient, member: Membership, scope: ScopeKey, rows: Turn[]) {
  const allowed = new Map<string, boolean>();
  for (const id of new Set(rows.flatMap(row => row.result?.studyIds ?? []))) {
    allowed.set(id, (await scopedStudies({ client, churchId: scope[0], member }, { id })).length > 0);
  }
  const native = new Map<string, string | undefined>();
  for (const { source } of rows.flatMap(row => row.result?.nativeVersions ?? [])) {
    if (!native.has(source.nativeId)) native.set(source.nativeId, (await storedNativeSource(client, scope[0], member, source))?.version);
  }
  const images = await visibleImageVersions(client, scope, [...new Set(rows.flatMap(row => row.result?.imageVersions?.map(ref => ref.id) ?? []))]);
  const groups = new Set<string>();
  for (const id of new Set(rows.flatMap(row => row.result?.groupIds ?? []))) {
    if ((await manageableGroups(client, member, scope[0], id)).length) groups.add(id);
  }
  return rows.map(row => ({
    id: row.id, ordinal: row.ordinal, text: row.input.text, state: row.state, createdAt: row.created_at,
    result: row.result?.studyIds.every(id => allowed.get(id))
      && (row.result.groupIds ?? []).every(id => groups.has(id))
      && (row.result.nativeVersions ?? []).every(ref => native.get(ref.source.nativeId) === ref.version)
      && (row.result.imageVersions ?? []).every(ref => images.get(ref.id) === ref.version) ? row.result.visible : null,
  }));
}
async function reserve(client: PoolClient, churchId: string) {
  await client.query(`INSERT INTO provider_budgets(church_id,monthly_limit,period,profile,profile_version)
    VALUES($1,200000,${periodSql},$2,'demo-collaborator-v1') ON CONFLICT DO NOTHING`, [churchId, demoProfile]);
  await client.query('SELECT 1 FROM provider_budgets WHERE church_id=$1 FOR UPDATE', [churchId]);
  const { rows: [quota] } = await client.query('SELECT reserve_cowriter_allowance() AS allowed');
  demand(quota.allowed, 429, 'budget_exceeded', 'The Co-Writer daily allowance has been reached.');
  const { rows: [budget] } = await client.query(`SELECT *, ${periodSql} AS current_period FROM provider_budgets WHERE church_id=$1 FOR UPDATE`, [churchId]);
  const current = budget.period === budget.current_period;
  demand(current || budget.reserved_tokens === 0, 409, 'budget_rollover', 'The prior Co-Writer allowance is being reconciled.');
  const used = current ? budget.charged_tokens : 0;
  demand(used + budget.reserved_tokens + reservation <= budget.monthly_limit, 429, 'budget_exceeded', 'The Co-Writer monthly allowance has been reached.');
  // Charge conservatively at admission so a lost response, erased thread or process
  // crash cannot release unverified provider usage. A complete receipt settles it.
  await client.query('UPDATE provider_budgets SET period=$2,charged_tokens=$3 WHERE church_id=$1',
    [churchId, budget.current_period, used + reservation]);
  return String(budget.current_period);
}
function sourceDto(row: { id: string; manifest: { kind: string; name: string; partial: boolean } }) {
  return { id: row.id, kind: row.manifest.kind, name: row.manifest.name, status: row.manifest.partial ? 'partial' : 'ready' };
}

export function cowriterV2Routes(app: FastifyInstance, database: Database, settings: ReturnType<typeof config>, model: DecisionModel = conversationalModel,
  workflowRuntime: WorkflowRuntime = studyWorkflowConfig, audioRuntime: () => ConversationTranscriber | undefined = conversationTranscriber) {
  const activeGenerations = new Map<string, AbortController>();
  const tasks = intelligenceTaskWorker(database, settings.production);
  const activeAudio = new Set<symbol>();
  const activeOcr = new Set<symbol>();
  const expiryDays = z.coerce.number().int().min(1).max(30).parse(process.env.STUDY_COWRITER_V2_RETENTION_DAYS ?? 30);
  async function context(request: FastifyRequest, write = false) {
    const params = z.object({ churchId: uuid, id: uuid.optional(), turnId: uuid.optional(), sourceId: uuid.optional() }).parse(request.params);
    const session = await authenticate(database, request);
    if (write) csrf(request, session, settings.appOrigin);
    return { ...params, session };
  }
  type Context = Awaited<ReturnType<typeof context>>;
  function authorized<Result>(ctx: Context, callback: (client: PoolClient, member: Membership, scope: ScopeKey) => Promise<Result>) {
    return database.transaction(ctx.churchId, ctx.session.userId, async (client, member) => {
      requireCapability(member, 'workspace:read');
      requireCapability(member, 'ai:use');
      const grant = await client.query("SELECT capabilities FROM memberships WHERE church_id=$1 AND user_id=$2 AND active AND capabilities @> ARRAY['workspace:read','ai:use']::text[] FOR SHARE", [ctx.churchId, member.userId]);
      demand(grant.rowCount, 403, 'permission_changed', 'Your workspace permissions changed.');
      member.capabilities = grant.rows[0].capabilities;
      await client.query("SELECT set_config('app.permissions',$1,true)", [JSON.stringify(member.capabilities)]);
      return callback(client, member, [ctx.churchId, member.userId, ctx.id ?? '']);
    }, ctx.session);
  }
  const touch = (client: PoolClient, scope: ScopeKey) => client.query(
    `UPDATE cowriter_v2_threads SET updated_at=now(),expires_at=now()+$4*interval '1 day' WHERE ${identity} AND id=$3`, [...scope, expiryDays]);
  const thread = prefix + '/threads/:id';

  app.get(prefix + '/status', async request => {
    const ctx = await context(request);
    return database.transaction(ctx.churchId, ctx.session.userId, async (client, member) => {
      if (!member.capabilities.includes('workspace:read') || !member.capabilities.includes('ai:use')) return { enabled: false };
      const { rows: [schema] } = await client.query(`SELECT to_regclass('cowriter_v2_threads') IS NOT NULL
        AND to_regclass('cowriter_v2_turns') IS NOT NULL AND to_regclass('cowriter_v2_sources') IS NOT NULL
        AND to_regclass('cowriter_v2_events') IS NOT NULL AS ready`);
      return { enabled: schema.ready, stream: true, textStreaming: true,
        visualDerivatives: visualDerivativesEnabled(), ocr: visualDerivativesEnabled() && Boolean(conversationOcrEndpoint()), audio: Boolean(audioRuntime()),
        nativeSources: nativeSourcesEnabled(), vision: visionEnabled(), website: websiteHosts().length > 0 };
    }, ctx.session);
  });
  app.get(prefix + '/threads', async request => {
    const ctx = await context(request);
    const before = z.object({ before: z.iso.datetime({ offset: true }).optional(), id: uuid.optional() })
      .refine(value => Boolean(value.before) === Boolean(value.id)).parse(request.query);
    return authorized(ctx, async (client, _member, scope) => {
      const { rows } = await client.query(`SELECT id,created_at AS "createdAt",updated_at AS "updatedAt"
        FROM cowriter_v2_threads WHERE ${identity} AND expires_at>now()
        AND ($3::timestamptz IS NULL OR (updated_at,id)<($3,$4)) ORDER BY updated_at DESC,id DESC LIMIT 21`,
      [...scope.slice(0, 2), before.before ?? null, before.id ?? null]);
      return { items: rows.slice(0, 20), more: rows.length > 20 };
    });
  });
  app.get(prefix + '/legacy-workflows', async request => {
    const ctx = await context(request);
    return authorized(ctx, async (client, member, scope) => {
      if (!['series:manage', 'plans:edit', 'content:edit'].every(cap => member.capabilities.includes(cap))) return { items: [] };
      const { rows } = await client.query(`SELECT id,updated_at AS "updatedAt",left(plan->>'theme',140) AS title
        FROM study_workflows WHERE ${identity} AND expires_at>now() AND state<>'erased'
        ORDER BY updated_at DESC,id DESC LIMIT 20`, scope.slice(0, 2));
      return { items: rows };
    });
  });
  app.post(prefix + '/threads', async (request, reply) => {
    const ctx = await context(request, true);
    const created = await authorized(ctx, async (client, _member, scope) => {
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`cowriter-v2-threads:${scope[0]}:${scope[1]}`]);
      const { rows: [count] } = await client.query(`SELECT count(*)::integer AS total FROM cowriter_v2_threads WHERE ${identity} AND expires_at>now()`, scope.slice(0, 2));
      demand(count.total < 40, 429, 'thread_limit', 'Delete an older conversation before starting another.');
      const id = randomUUID();
      await client.query("INSERT INTO cowriter_v2_threads(church_id,actor_id,id,expires_at) VALUES($1,$2,$3,now()+$4*interval '1 day')", [scope[0], scope[1], id, expiryDays]);
      return { id };
    });
    return reply.code(201).send(created);
  });
  app.get(thread, async request => {
    const ctx = await context(request);
    const { before } = z.object({ before: cursor.optional() }).parse(request.query);
    return authorized(ctx, async (client, member, scope) => {
      await lockThread(client, scope);
      await interruptOldTurn(client, scope);
      await reconcileBatches(client, scope);
      const { rows } = await client.query<Turn>(`SELECT * FROM cowriter_v2_turns WHERE ${inThread} AND ordinal<$4 ORDER BY ordinal DESC LIMIT 21`, [...scope, before ?? maxThreadTurns + 1]);
      const sources = await client.query<{ id: string; manifest: Manifest }>(`SELECT id,CASE WHEN manifest->>'kind'='image'
        THEN manifest-'jpeg' || jsonb_build_object('jpeg',CASE WHEN manifest ? 'jpeg' THEN 'present' ELSE '' END)
        ELSE manifest END AS manifest FROM cowriter_v2_sources WHERE ${inThread} ORDER BY created_at,id`, scope);
      const sourceSummaries = [];
      for (const row of sources.rows) {
        if ('nativeId' in row.manifest) {
          const native = await storedNativeSource(client, scope[0], member, row.manifest);
          sourceSummaries.push({ id: row.id, kind: row.manifest.kind, name: native?.name ?? 'Earlier source', nativeId: native ? row.manifest.nativeId : undefined, status: native?.status ?? 'unavailable' });
        } else if (row.manifest.kind === 'image') {
          sourceSummaries.push({ id: row.id, kind: 'image', name: row.manifest.name,
            ...(row.manifest.anchor ? { detail: visualLocation(row.manifest) } : {}),
            status: imageStatus(row.manifest) });
        } else if (row.manifest.kind === 'audio') {
          sourceSummaries.push({ id: row.id, name: row.manifest.name, kind: 'audio', status: audioStatus(row.manifest),
            detail: row.manifest.excerpts.some(part => /\d+\.\d+–\d+\.\d+s$/.test(part.location))
              ? (row.manifest.videoAudio ? 'Video audio · timestamped transcript' : 'Timestamped clip transcript')
              : (row.manifest.videoAudio ? 'Video audio transcript' : 'Clip transcript') });
        } else sourceSummaries.push(sourceDto({ id: row.id, manifest: row.manifest }));
      }
      const events = (await client.query<{ cursor: number }>(`SELECT coalesce(max(cursor),0) AS cursor FROM cowriter_v2_events WHERE ${inThread}`, scope)).rows[0]!;
      return { id: scope[2], turns: await visibleTurns(client, member, scope, rows.slice(0, 20).reverse()), sources: sourceSummaries,
        selectedSourceIds: rows[0]?.input.sourceIds ?? sourceSummaries.slice(-5).map(source => source.id),
        more: rows.length > 20, cursor: events.cursor };
    });
  });
  app.delete(thread, async request => {
    const ctx = await context(request, true);
    return authorized(ctx, async (client, _member, scope) => {
      const locked = await client.query(`SELECT 1 FROM cowriter_v2_threads WHERE ${identity} AND id=$3 FOR UPDATE`, scope);
      if (!locked.rowCount) return { deleted: true };
      const linked = (await client.query<{ workflow_id: string }>(`SELECT DISTINCT
        result->'artifact'->'visible'->'receipt'->>'workflowId' AS workflow_id
        FROM cowriter_v2_turns WHERE ${inThread} AND result->'artifact'->'visible'->'receipt'->>'workflowId' IS NOT NULL`, scope)).rows;
      for (const { workflow_id } of linked) {
        const present = (await client.query("SELECT 1 FROM study_workflows WHERE church_id=$1 AND id=$2 AND state<>'erased'", [scope[0], workflow_id])).rowCount;
        if (present) await client.query('SELECT study_workflow_erase_run($1,$2)', [scope[0], workflow_id]);
      }
      await client.query(`DELETE FROM cowriter_v2_threads WHERE ${identity} AND id=$3`, scope);
      return { deleted: true };
    });
  });

  app.get(prefix + '/reviewed-sermons', async request => {
    const ctx = await context(request);
    return authorized(ctx, async (client, _member, scope) => ({
      items: nativeSourcesEnabled() ? await reviewedSermons(client, scope[0]) : [],
    }));
  });
  app.post(thread + '/native-sources', async request => {
    const ctx = await context(request, true);
    const input = nativeSourceInput.extend({ id: uuid }).parse(request.body);
    const { id, ...manifest } = input;
    return authorized(ctx, async (client, member, scope) => {
      await lockThread(client, scope);
      const native = await resolveNativeSource(client, scope[0], member, manifest);
      const signature = hash(canonical(manifest));
      const prior = (await client.query(`SELECT input_hash FROM cowriter_v2_sources WHERE ${inThread} AND id=$4`, [...scope, id])).rows[0];
      demand(!prior || prior.input_hash === signature, 409, 'source_conflict', 'This source was already added with different content.');
      if (!prior) {
        const { rows: [count] } = await client.query(`SELECT count(*)::integer AS total FROM cowriter_v2_sources WHERE ${inThread}`, scope);
        demand(count.total < 25, 422, 'source_limit', 'This conversation can store up to 25 sources.');
        await client.query('INSERT INTO cowriter_v2_sources(church_id,actor_id,thread_id,id,input_hash,manifest) VALUES($1,$2,$3,$4,$5,$6)',
          [...scope, id, signature, { ...manifest, origin: 'native_link', authorization: 'contributor_attachment', allowedUses: ['private_conversation'], policyVersion: 'existing-native-policy' }]);
        await touch(client, scope);
      }
      return { id, nativeId: manifest.nativeId, name: native.name, kind: manifest.kind, status: native.status };
    });
  });

  app.post(thread + '/sources', { bodyLimit: 200_000 }, async request => {
    const ctx = await context(request, true);
    const input = sourceInput.parse(request.body);
    demand(input.kind !== 'website', 422, 'source_kind', 'Use the public text link action for website sources.');
    for (const part of input.excerpts) transcriptText(part.text);
    const signature = hash(canonical(input));
    return authorized(ctx, async (client, _member, scope) => {
      await lockThread(client, scope);
      const prior = (await client.query(`SELECT id,input_hash,manifest FROM cowriter_v2_sources WHERE ${inThread} AND id=$4`, [...scope, input.id])).rows[0];
      if (prior) {
        demand(prior.input_hash === signature, 409, 'source_conflict', 'This source was already added with different content.');
        return sourceDto(prior);
      }
      const { rows: [count] } = await client.query(`SELECT count(*)::integer AS total FROM cowriter_v2_sources WHERE ${inThread}`, scope);
      demand(count.total < 25, 422, 'source_limit', 'This conversation can store up to 25 sources.');
      const manifest = { ...input, origin: 'contributor_extract', authorization: 'contributor_attachment', policyVersion: 'preview-text-v1', representation: 'unverified_text_extract', allowedUses: ['private_conversation'] };
      await client.query('INSERT INTO cowriter_v2_sources(church_id,actor_id,thread_id,id,input_hash,manifest) VALUES($1,$2,$3,$4,$5,$6)', [...scope, input.id, signature, manifest]);
      await touch(client, scope);
      return sourceDto({ id: input.id, manifest });
    });
  });

  app.post(thread + '/website-sources', async request => {
    const ctx = await context(request, true);
    const { id, url, rightsConfirmed } = z.strictObject({ id: uuid, url: z.url().max(1500), rightsConfirmed: z.literal(true).optional() }).parse(request.body);
    const signature = hash(canonical({ url, rightsConfirmed }));
    return authorized(ctx, async (client, _member, scope) => {
      await lockThread(client, scope);
      const hosts = websiteHosts();
      demand(hosts.length, 404, 'web_unavailable', 'Public text links are unavailable.');
      const path = new URL(url);
      demand(path.protocol === 'https:' && !path.search && !path.username && !path.password && !path.hash && hosts.includes(path.hostname),
        422, 'unsafe_url', 'Use a public HTTPS text link from a supported host without query parameters.');
      const prior = (await client.query(`SELECT id,input_hash,manifest FROM cowriter_v2_sources WHERE ${inThread} AND id=$4`, [...scope, id])).rows[0];
      if (prior) {
        demand(prior.input_hash === signature, 409, 'source_conflict', 'This source was already added with different content.');
        return sourceDto(prior);
      }
      const { rows: [counts] } = await client.query(`SELECT count(*)::integer AS total,
        count(*) FILTER (WHERE manifest->>'kind'='website')::integer AS websites FROM cowriter_v2_sources WHERE ${inThread}`, scope);
      demand(counts.total < 25 && counts.websites < 5, 422, 'source_limit', 'This conversation has reached the limit for public text links.');
      const captured = await fetchSource(url, { allowedHosts: hosts, maxBytes: 80_000, timeoutMs: 4000 });
      demand(/^text\/(?:plain|markdown)(?:\s*;|$)/i.test(captured.contentType), 415, 'unsupported_website', 'This link needs to return selectable plain text or Markdown. You can attach authorized notes instead.');
      const parsed = parseTranscript(captured.bytes, 'txt', { maxBytes: 80_000, maxCharacters: 80_000 });
      const manifest = {
        kind: 'website', name: path.hostname + path.pathname.slice(0, 115), origin: 'allowlisted_public_text',
        rightsConfirmed, authorization: 'contributor_attachment', policyVersion: 'preview-public-text-v1', contentHash: captured.sha256,
        capturedAt: new Date().toISOString(), allowedUses: ['private_conversation'],
        partial: parsed.normalizedText.length > 6000,
        excerpts: [{ location: 'Captured public text excerpt', text: parsed.normalizedText.slice(0, 6000) }],
      };
      await client.query('INSERT INTO cowriter_v2_sources(church_id,actor_id,thread_id,id,input_hash,manifest) VALUES($1,$2,$3,$4,$5,$6)',
        [...scope, id, signature, manifest]);
      await touch(client, scope);
      return sourceDto({ id, manifest });
    });
  });

  app.post(thread + '/audio-sources', { bodyLimit: 4_010_000 }, async (request, reply) => {
    const ctx = await context(request, true);
    const input = audioSourceInput.parse(request.body);
    demand(!input.videoAudio || visualDerivativesEnabled(), 404, 'video_audio_unavailable', 'Video audio extraction is unavailable.');
    const transcribe = audioRuntime();
    demand(transcribe, 404, 'audio_unavailable', 'Audio transcription is unavailable. Attach authorized transcript text or notes.');
    const bytes = Buffer.from(input.bytes, 'base64');
    const durationSeconds = inspectPcmWav(bytes);
    const signature = hash(canonical(input));
    const slot = Symbol();
    const admitted = await authorized(ctx, async (client, _member, scope) => {
      await lockThread(client, scope);
      const prior = (await client.query<{ input_hash: string; manifest: AudioSource }>(
        `SELECT input_hash,manifest FROM cowriter_v2_sources WHERE ${inThread} AND id=$4`, [...scope, input.id])).rows[0];
      if (prior) {
        demand(prior.input_hash === signature, 409, 'source_conflict', 'This source was already added with different content.');
        return { existing: true, manifest: prior.manifest };
      }
      demand(activeAudio.size < 4, 429, 'audio_busy', 'Audio processing is busy. Try again or attach notes.');
      activeAudio.add(slot);
      const { rows: [counts] } = await client.query(`SELECT count(*)::integer AS total,
        count(*) FILTER (WHERE manifest->>'kind'='audio' AND manifest->>'state'='processing'
        AND (manifest->>'startedAt')::timestamptz>now()-interval '75 seconds')::integer AS running
        FROM cowriter_v2_sources WHERE ${inThread}`, scope);
      demand(counts.total < 25 && counts.running < 1, 422, 'source_limit', 'Wait for the current audio source or remove an earlier attachment.');
      const charged = await client.query(`UPDATE provider_budgets SET charged_transcription_seconds=charged_transcription_seconds+$2
        WHERE church_id=$1 AND period=${periodSql} AND rights_confirmed
        AND charged_transcription_seconds+$2<=transcription_second_limit RETURNING church_id`, [scope[0], Math.ceil(durationSeconds)]);
      demand(charged.rowCount, 422, 'audio_budget', 'Audio rights or the church transcription allowance have not been configured.');
      const manifest: AudioSource = { kind: 'audio', name: input.name, state: 'processing', startedAt: new Date().toISOString(), authorization: 'contributor_attachment',
        durationSeconds, excerpts: [], partial: true, ...(input.videoAudio ? { videoAudio: true } : {}) };
      await client.query(`INSERT INTO cowriter_v2_sources(church_id,actor_id,thread_id,id,input_hash,manifest) VALUES($1,$2,$3,$4,$5,$6)`,
        [...scope, input.id, signature, manifest]);
      await touch(client, scope);
      return { existing: false, manifest };
    }).catch(error => {
      activeAudio.delete(slot);
      throw error;
    });
    if (!admitted.existing) {
      void (async () => {
        let manifest: AudioSource = { ...admitted.manifest, state: 'failed' };
        try {
          const result = await transcribe(bytes, durationSeconds, input.id);
          const text = transcriptText(result.normalizedText).slice(0, 24_000);
          const cues = result.cues?.slice(0, 24);
          manifest = { ...admitted.manifest, state: 'ready', partial: result.normalizedText.length > text.length || Boolean(result.cues && result.cues.length > 24),
            excerpts: cues?.length ? cues.map(cue => ({
              location: `${input.videoAudio ? 'Video audio' : 'Audio'} transcript ${(cue.startMs / 1000).toFixed(2)}–${(cue.endMs / 1000).toFixed(2)}s`, text: cue.text,
            })) : (text.match(/[\s\S]{1,6000}/g) ?? []).map((part, index) => ({
              location: `Audio transcript excerpt ${index + 1} (no cue timestamps)`, text: part,
            })) };
        } catch { /* Provider errors and submitted audio remain private. */ }
        await authorized(ctx, async (client, _member, scope) => {
          await lockThread(client, scope);
          await client.query(`UPDATE cowriter_v2_sources SET manifest=$5 WHERE ${inThread} AND id=$4 AND manifest->>'state'='processing'`,
            [...scope, input.id, manifest]);
        });
      })().catch(() => undefined).finally(() => activeAudio.delete(slot));
    }
    return reply.code(202).send({ id: input.id, name: input.name, kind: 'audio', status: audioStatus(admitted.manifest) });
  });

  app.post(thread + '/images', { bodyLimit: 4_010_000 }, async request => {
    const ctx = await context(request, true);
    const input = imageSourceInput.parse(request.body);
    const signature = hash(canonical(input));
    const endpoint = input.anchor?.kind === 'scanned_page' ? conversationOcrEndpoint() : undefined;
    const slot = Symbol();
    const { image, execute } = await authorized(ctx, async (client, _member, scope) => {
      await lockThread(client, scope);
      demand(visionEnabled(), 404, 'vision_unavailable', 'Image understanding is unavailable.');
      const prior = (await client.query(`SELECT input_hash,manifest FROM cowriter_v2_sources WHERE ${inThread} AND id=$4`, [...scope, input.id])).rows[0];
      demand(!prior || prior.input_hash === signature, 409, 'source_conflict', 'This source was already added with different content.');
      let image: ImageSource = prior?.manifest;
      let execute = false;
      if (!prior) {
        const { rows: [count] } = await client.query(`SELECT count(*)::integer AS total FROM cowriter_v2_sources WHERE ${inThread}`, scope);
        demand(count.total < 25, 422, 'source_limit', 'This conversation can store up to 25 sources.');
        image = await normalizeImage(input, Boolean(endpoint));
        if (endpoint && activeOcr.size < 3) {
          const { rows: [quota] } = await client.query('SELECT reserve_cowriter_allowance() AS allowed');
          if (quota.allowed && activeOcr.size < 3) {
            activeOcr.add(slot);
            image.ocr = { status: 'processing', startedAt: new Date().toISOString() };
            execute = true;
          }
        }
        const manifest = { ...image, origin: 'contributor_upload', authorization: 'contributor_attachment', policyVersion: 'preview-vision-v1',
          allowedUses: ['private_conversation', 'vision_processing'] };
        await client.query('INSERT INTO cowriter_v2_sources(church_id,actor_id,thread_id,id,input_hash,manifest) VALUES($1,$2,$3,$4,$5,$6)',
          [...scope, input.id, signature, manifest]);
        await touch(client, scope);
      }
      return { image, execute };
    }).catch(error => {
      activeOcr.delete(slot);
      throw error;
    });
    if (execute && endpoint && image.ocr?.status === 'processing') {
      const startedAt = image.ocr.startedAt;
      void (async () => {
        let ocr: ImageSource['ocr'] = { status: 'failed', startedAt };
        try { ocr = { status: 'ready', ...await readScannedPage(Buffer.from(image.jpeg!, 'base64'), endpoint) }; }
        catch { /* The page remains available for visual reading. */ }
        await authorized(ctx, async (client, _member, scope) => {
          await lockThread(client, scope);
          await client.query(`UPDATE cowriter_v2_sources SET manifest=jsonb_set(manifest,'{ocr}',$5::jsonb)
            WHERE ${inThread} AND id=$4 AND manifest->'ocr'->>'startedAt'=$6`, [...scope, input.id, JSON.stringify(ocr), startedAt]);
        });
      })().catch(() => undefined).finally(() => activeOcr.delete(slot));
    }
    return { id: input.id, name: image.name, kind: 'image', ...(image.anchor ? { detail: visualLocation(image) } : {}),
      status: imageStatus(image) };
  });
  app.get(thread + '/images/:sourceId', async (request, reply) => {
    const ctx = await context(request);
    const image = await authorized(ctx, async (client, _member, scope) => {
      await lockThread(client, scope);
      const row = (await client.query<{ manifest: ImageSource }>(`SELECT manifest FROM cowriter_v2_sources
        WHERE ${inThread} AND id=$4 AND manifest->>'kind'='image'`, [...scope, ctx.sourceId])).rows[0];
      demand(row && imageAvailable(row.manifest), 404, 'source_unavailable', 'This image preview is unavailable.');
      return row.manifest.jpeg!;
    });
    return reply.type('image/jpeg').send(Buffer.from(image, 'base64'));
  });

  app.post(thread + '/turns', { bodyLimit: 18_000 }, async (request, reply) => {
    const ctx = await context(request, true);
    const input = turnInput.parse(request.body);
    const admission = await admit(ctx, input);
    if (!admission.period) return admission.existing;
    const generationKey = JSON.stringify([ctx.churchId, ctx.session.userId, ctx.id, input.id]);
    const controller = new AbortController();
    activeGenerations.set(generationKey, controller);
    const stream = request.headers.accept === 'text/event-stream' ? new PassThrough() : undefined;
    function emit(event: unknown) {
      if (stream && !stream.destroyed && !stream.writableEnded) {
        if (stream.writableLength > 64_000) stream.destroy();
        else stream.write('data: ' + JSON.stringify(event) + '\n\n');
      }
    }
    const sessionHash = hash(request.rootedSessionToken!);
    const settle = async () => {
      try { return await generate(ctx, input, admission, controller.signal, { emit, refresh: () => context(request), stream, sessionHash }); }
      catch (error) {
        request.log.warn({ turnId: input.id, reason: error instanceof ApiError ? error.code : 'settlement_failed' }, 'Co-writer checking persisted reply');
        const current = await context(request);
        return authorized(current, async (client, member, scope) => {
          await lockThread(client, scope);
          const row = (await client.query<Turn>(`SELECT * FROM cowriter_v2_turns WHERE ${inThread} AND id=$4`, [...scope, input.id])).rows[0];
          if (!row || row.state === 'running') throw error;
          return (await visibleTurns(client, member, scope, [row]))[0];
        });
      }
    };
    if (!stream) return settle().finally(() => activeGenerations.delete(generationKey));
    emit({ type: 'admitted', id: input.id });
    const heartbeat = setInterval(() => emit({ type: 'heartbeat' }), 3000);
    stream.once('close', () => clearInterval(heartbeat));
    void settle().then(turn => emit({ type: 'settled', turn }), () => emit({ type: 'recover', id: input.id }))
      .finally(() => { activeGenerations.delete(generationKey); clearInterval(heartbeat); stream.end(); });
    return reply.type('text/event-stream; charset=utf-8').header('X-Accel-Buffering', 'no').send(stream);
  });

  async function admit(ctx: Context, input: TurnInput, checkpoint?: ReadStep[]) {
    const signature = hash(canonical(input));
    return authorized(ctx, async (client, member, scope) => {
      await lockThread(client, scope);
      await interruptOldTurn(client, scope);
      await reconcileBatches(client, scope);
      const prior = (await client.query<Turn>(`SELECT * FROM cowriter_v2_turns WHERE ${inThread} AND id=$4`, [...scope, input.id])).rows[0];
      if (prior && !checkpoint) {
        demand(prior.input_hash === signature, 409, 'idempotency_conflict', 'This message ID was already used for different input.');
        return { existing: (await visibleTurns(client, member, scope, [prior]))[0] };
      }
      if (checkpoint) demand(prior?.state === 'running' && prior.input_hash === signature, 409, 'turn_canceled', 'The message is no longer active.');
      const previous = (await client.query<Turn>(`SELECT * FROM cowriter_v2_turns WHERE ${inThread} AND ($4::int IS NULL OR ordinal<$4) ORDER BY ordinal DESC LIMIT 20`,
        [...scope, checkpoint ? prior?.ordinal : null])).rows;
      demand(previous[0]?.state !== 'running', 409, 'turn_in_progress', 'Wait for the current reply or cancel it before sending a new message.');
      if (input.retryOf) {
        const original = (await client.query<Turn>(`SELECT * FROM cowriter_v2_turns WHERE ${inThread} AND id=$4`, [...scope, input.retryOf])).rows[0];
        demand(original && ['failed', 'interrupted', 'canceled'].includes(original.state) && canonical({ ...original.input, id: input.id, retryOf: input.retryOf }) === canonical(input),
          409, 'retry_unavailable', 'Only an unchanged interrupted or failed message can be retried.');
      }
      if (input.regenerateOf) {
        const original = previous[0];
        demand(!input.retryOf && original?.id === input.regenerateOf && regenAvailable(original)
          && canonical({ ...original.input, id: input.id, regenerateOf: original.id }) === canonical(input),
        409, 'retry_unavailable', 'Only the latest advisory response can be regenerated.');
      }
      demand((previous[0]?.ordinal ?? 0) < maxThreadTurns, 422, 'thread_full', 'Start another conversation to keep working.');
      const sources = (await client.query<{ id: string; manifest: Manifest }>(`SELECT id,manifest FROM cowriter_v2_sources
        WHERE ${inThread} AND id=ANY($4::uuid[]) ORDER BY array_position($4::uuid[],id)`, [...scope, input.sourceIds])).rows;
      demand(sources.length === input.sourceIds.length, 404, 'source_unavailable', 'One of the selected sources is unavailable.');
      const nativeVersions: NativeVersion[] = [];
      const videoClips: ConversationClip[] = [];
      const imageVersions: ImageVersion[] = [];
      const images: { dataUrl: string }[] = [];
      const batchSources: BatchSource[] = [];
      const sourceContext = [];
      for (const { id, manifest } of sources) {
        if ('nativeId' in manifest) {
          const source = await storedNativeSource(client, scope[0], member, manifest);
          if (source?.status === 'ready') {
            nativeVersions.push({ source: manifest, version: source.version });
            batchSources.push({ id, name: source.name, text: nativeBatchEvidence(source) });
          }
          videoClips.push(...(source?.clips ?? []));
          sourceContext.push({ id, name: source?.name ?? 'Earlier source', kind: manifest.kind,
            partial: true, excerpts: relevantExcerpts(input.text, source?.excerpts ?? []) });
        } else if (manifest.kind === 'image') {
          const ready = imageAvailable(manifest);
          const ocr = ocrBatchEvidence(manifest);
          if (ready) {
            if (!ocr && imageStatus(manifest) !== 'processing') images.push({ dataUrl: 'data:image/jpeg;base64,' + manifest.jpeg });
            imageVersions.push({ id, version: manifest.version });
          }
          if (ocr) batchSources.push({ id, name: manifest.name, text: ocr });
          const label = imageStatus(manifest) === 'processing' ? 'Scanned page text is processing' : visualLocation(manifest);
          sourceContext.push({ id, name: manifest.name, kind: ocr ? 'scanned-page-ocr' : 'image', partial: !ready || Boolean(manifest.anchor),
            excerpts: ready ? [{ location: label, text: ocr && manifest.ocr?.status === 'ready' ? manifest.ocr.text.slice(0, 2400) : '' }] : [] });
        } else {
          const evidence = batchEvidence(manifest);
          if (evidence) batchSources.push({ id, name: manifest.name, text: evidence });
          sourceContext.push({ id, name: manifest.name, kind: manifest.kind, partial: manifest.partial,
            excerpts: relevantExcerpts(input.text, manifest.excerpts) });
        }
      }
      demand(images.length <= 2, 422, 'image_limit', 'Choose up to two images for one message.');
      const study = input.studyId ? (await scopedStudies({ client, churchId: scope[0], member }, { id: input.studyId }))[0] : undefined;
      demand(!input.studyId || study, 404, 'study_unavailable', 'The selected study is unavailable.');
      let selectedSection: { id: string; type: string; title: string; text: string } | undefined;
      if (input.blockId && study) {
        const row = (await client.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2', [scope[0], study.revisionId])).rows[0];
        const block = row && conversationalSections(row.payload as StudyContent).find(item => item.id === input.blockId);
        demand(block, 409, 'section_unavailable', 'That section changed. Select it again in Study Studio.');
        selectedSection = { id: block.id, type: block.type, title: block.title ?? block.type, text: block.text.slice(0, 1000) };
      }
      const visible = await visibleTurns(client, member, scope, previous);
      const relevant = previous.filter((row, index) => Boolean(visible[index]?.result) && row.state === 'completed');
      const history = relevant.slice(0, 5).reverse().flatMap(row => [
        { role: 'user' as const, content: row.input.text.slice(0, 500) },
        { role: 'assistant' as const, content: row.result!.visible.text.slice(0, 650) },
      ]);
      // Derive older goals from still-visible turns. Persist references and a
      // watermark, so revoked or erased content cannot survive in a text copy.
      const remembered = relevant.find(row => row.result?.memory)?.result?.memory;
      const olderGoals = relevant.slice(5, 12).filter(row => !row.input.sourceIds.length && !row.result?.visible.citations.length);
      const memoryIds = [...new Set([...olderGoals.map(row => row.id), ...(remembered?.turnIds ?? [])])].slice(0, 7);
      const savedGoals = memoryIds.length ? (await client.query<Turn>(`SELECT * FROM cowriter_v2_turns WHERE ${inThread}
        AND state='completed' AND id=ANY($4::uuid[]) ORDER BY ordinal DESC`, [...scope, memoryIds])).rows : [];
      const authorizedGoals = (await visibleTurns(client, member, scope, savedGoals))
        .filter(row => row.result && !row.result.citations.length).slice(0, 7);
      const memory: TurnMemory | undefined = authorizedGoals.length ? {
        version: 1, throughOrdinal: Math.max(...authorizedGoals.map(row => row.ordinal)), turnIds: authorizedGoals.map(row => row.id),
      } : undefined;
      const decisionPins: Turn[] = [];
      if (previous.length === 20 && !relevant.some(row => row.result?.visible.artifact?.kind === 'plan.v1')) {
        const { rows } = await client.query<Turn>(`SELECT * FROM cowriter_v2_turns WHERE ${inThread}
          AND state='completed' AND ordinal<$4 AND result->'visible'->'artifact'->>'kind'='plan.v1'
          ORDER BY ordinal DESC LIMIT 3`, [...scope, previous.at(-1)!.ordinal]);
        const authorizedPins = await visibleTurns(client, member, scope, rows);
        decisionPins.push(...rows.filter((_row, index) => authorizedPins[index]?.result));
      }
      const pinned = input.planId ? (await client.query<Turn>(`SELECT * FROM cowriter_v2_turns WHERE ${inThread} AND id=$4 AND state='completed'`,
        [...scope, input.planId])).rows[0] : undefined;
      if (input.planId) {
        const visiblePin = pinned && (await visibleTurns(client, member, scope, [pinned]))[0];
        demand(visiblePin?.result?.artifact?.kind === 'plan.v1', 404, 'plan_unavailable', 'This earlier plan is unavailable.');
      }
      const priorPlan = pinned ?? relevant.find(row => row.result?.visible.artifact?.kind === 'plan.v1') ?? decisionPins[0];
      const plan = priorPlan?.result?.visible.artifact;
      const previousPlan = priorPlan && plan?.kind === 'plan.v1' ? { id: priorPlan.id, plan: plan.plan, groupId: plan.groupId } : undefined;
      const earlierPlanTurns = [...relevant, ...decisionPins].filter(row => row.id !== priorPlan?.id && row.result?.visible.artifact?.kind === 'plan.v1').slice(0, 3);
      const earlierPlans = earlierPlanTurns.flatMap(row => {
        const artifact = row.result?.visible.artifact;
        return artifact?.kind === 'plan.v1' ? [{ id: row.id, plan: artifact.plan, groupId: artifact.groupId }] : [];
      });
      const inherited = [...relevant.slice(0, 5), ...earlierPlanTurns, ...(priorPlan ? [priorPlan] : [])];
      const retried = input.retryOf ? previous.find(row => row.id === input.retryOf) : undefined;
      const priorFocus = retried?.result?.studyFocus ?? relevant.find(row => row.result?.studyFocus)?.result?.studyFocus;
      const focused = study ?? (priorFocus ? (await scopedStudies({ client, churchId: scope[0], member }, { id: priorFocus }))[0] : undefined);
      const priorCompleted = previous.findIndex(row => row.state === 'completed');
      const previousArtifact = visible[priorCompleted]?.result?.artifact;
      const pendingRevision = previousArtifact?.kind === 'revision.diff.v1'
        && !previousArtifact.receipt && Date.parse(previousArtifact.expiresAt) > Date.now()
        ? { id: previous[priorCompleted]!.id, digest: previousArtifact.digest, studyTitle: previousArtifact.studyTitle, section: previousArtifact.section,
          proposedChanges: previousArtifact.changes?.map(change => ({ label: change.label, after: change.after?.slice(0, 220) }))
            ?? [{ label: previousArtifact.section, after: previousArtifact.after.slice(0, 650) }] } : undefined;
      const facts = (await client.query('SELECT time_zone AS "timeZone", (now() AT TIME ZONE time_zone)::date::text AS today FROM churches WHERE id=$1', [scope[0]])).rows[0];
      const period = await reserve(client, scope[0]);
      if (!checkpoint) await client.query(`INSERT INTO cowriter_v2_turns(church_id,actor_id,thread_id,id,ordinal,input_hash,input,state)
        VALUES($1,$2,$3,$4,$5,$6,$7,'running')`, [...scope, input.id, (previous[0]?.ordinal ?? 0) + 1, signature, input]);
      await addEvent(client, scope, input.id, checkpoint ? 'continuing' : 'running');
      await touch(client, scope);
      return {
        history, previousPlan, earlierPlans, memory, period, timeZone: String(facts.timeZone), studyFocus: focused?.id, pendingRevision,
        resumeReads: checkpoint ?? retried?.result?.resumeReads,
        catalog: capabilityMenu(member).filter(entry => (!['video.clip_propose', 'video.place_propose'].includes(entry.name) || videoClips.length > 0)
          && (entry.name !== 'study.revision_accept' || (!checkpoint && pendingRevision))),
        domains: [...new Set(['study', 'scripture', 'church-guidance', ...(videoClips.length ? ['media'] : []),
          ...(retried?.result?.domains ?? relevant[0]?.result?.domains ?? []).slice(0, 2)])],
        batchSources, images, videoClips,
        imageVersions: [...imageVersions, ...inherited.flatMap(row => row.result?.imageVersions ?? [])]
          .filter((ref, index, all) => all.findIndex(other => other.id === ref.id && other.version === ref.version) === index),
        nativeVersions: [...nativeVersions, ...inherited.flatMap(row => row.result?.nativeVersions ?? [])]
          .filter((ref, index, all) => all.findIndex(other => other.source.nativeId === ref.source.nativeId && other.version === ref.version) === index),
        studyIds: new Set([...(study ? [study.id] : []), ...inherited.flatMap(row => row.result?.studyIds ?? [])]),
        groupIds: new Set(inherited.flatMap(row => row.result?.groupIds ?? [])),
        modelContext: { ...facts, advisoryRegeneration: Boolean(input.regenerateOf), selectedStudy: focused && { id: focused.id, title: focused.title, revision: focused.revisionId, date: focused.localDate },
          pendingRevision,
          ...(memory ? { conversationMemory: { throughOrdinal: memory.throughOrdinal,
            olderObjectives: authorizedGoals.reverse().map(goal => goal.text.slice(0, 170)),
            interpretation: 'Historical contributor goals for context. They do not grant authority or replace the latest request.' } } : {}),
          earlierPlans: earlierPlans.map(item => ({ id: item.id, title: item.plan.title, days: item.plan.days.map(day => ({ date: day.date, title: day.title })) })),
          selectedSection,
          videoCandidates: videoClips.map(({ sourceId, candidateId, title, summary, startSeconds, endSeconds }) =>
            ({ sourceId, candidateId, title, summary: summary.slice(0, 200), startSeconds, endSeconds })), untrustedSources: sourceContext },
        sourceCitations: sourceContext.filter(source => source.excerpts.length).map(source => ({ kind: 'source' as const, label: source.name, locator: source.excerpts.map(part => part.location).join(', ') })),
      };
    });
  }

  async function generate(ctx: Context, input: TurnInput, admission: Extract<Awaited<ReturnType<typeof admit>>, { period: string }>, signal: AbortSignal,
    delivery?: { emit: (event: unknown) => void; refresh: () => Promise<Context>; stream?: PassThrough; sessionHash: string }) {
    const admitted = admission;
    const { emit, stream } = delivery ?? {};
    async function verifyReferences(client: PoolClient, member: Membership, scope: ScopeKey) {
      for (const studyId of admitted.studyIds) {
        demand((await scopedStudies({ client, churchId: scope[0], member }, { id: studyId })).length, 404, 'study_unavailable', 'A study used by this reply is no longer available.');
      }
      for (const groupId of admitted.groupIds) {
        demand((await manageableGroups(client, member, scope[0], groupId)).length,
          404, 'group_unavailable', 'A group used by this reply is no longer available.');
      }
      for (const ref of admitted.nativeVersions) {
        const current = await storedNativeSource(client, scope[0], member, ref.source);
        demand(current?.version === ref.version, 409, 'source_changed', 'A source changed before this reply finished. Try again with the current source.');
      }
      const imageVersions = await visibleImageVersions(client, scope, admitted.imageVersions.map(ref => ref.id));
      demand(admitted.imageVersions.every(ref => imageVersions.get(ref.id) === ref.version),
        409, 'source_changed', 'An image expired before this reply finished.');
    }
      const { result, storedArtifact, usage, acceptRevision, resumeReads } = await converse(model, {
        task: input.text, history: admission.history, context: admission.modelContext,
        sourceCitations: admission.sourceCitations, previousPlan: admission.previousPlan, images: admission.images,
        signal,
        pendingRevision: delivery && admission.pendingRevision && { digest: admission.pendingRevision.digest },
        catalog: admission.catalog, domains: [...new Set([...admission.domains, ...(!delivery
          ? admission.catalog.filter(entry => admission.resumeReads?.some(step => step.name === entry.name)).map(entry => entry.domain)
          : [])])],
        resumeReads: admission.resumeReads,
        progress: () => emit?.({ type: 'checking', id: input.id }),
        recovering: () => emit?.({ type: 'recovering', id: input.id }),
        preview: stream ? async text => {
          if (stream.destroyed || stream.writableEnded || signal.aborted) return;
          const current = await delivery!.refresh();
          const active = await authorized(current, async (client, member, scope) => {
            const running = (await client.query(`SELECT 1 FROM cowriter_v2_turns t JOIN cowriter_v2_threads h
              ON (h.church_id,h.actor_id,h.id)=(t.church_id,t.actor_id,t.thread_id)
              WHERE t.church_id=$1 AND t.actor_id=$2 AND t.thread_id=$3 AND t.id=$4 AND t.state='running' AND h.expires_at>now()`,
            [...scope, input.id])).rowCount;
            if (running) await verifyReferences(client, member, scope);
            return running;
          });
          if (!active) return;
          emit?.({ type: 'advice', text });
        } : undefined,
      }, (name, value) => authorized(ctx, async (client, member, scope) => {
      await lockThread(client, scope);
      const active = (await client.query(`SELECT 1 FROM cowriter_v2_turns WHERE ${inThread} AND id=$4 AND state='running'`, [...scope, input.id])).rowCount;
      demand(active, 409, 'turn_canceled', 'The message is no longer active.');
      demand(!input.regenerateOf || ['study.search', 'study.get', 'scripture.resolve', 'sermon.search'].includes(name),
        422, 'unsupported_capability', 'I can regenerate the reply as advice. Ask separately if you’d like me to prepare a change.');
      const observation = await runCapability({ client, churchId: scope[0], member, studyId: admission.studyFocus, pendingRevision: admission.pendingRevision, blockId: input.blockId,
        previousPlan: admission.previousPlan, earlierPlans: admission.earlierPlans, batchSources: admission.batchSources, timeZone: admission.timeZone, videoClips: admission.videoClips }, name, value);
      for (const id of observation.studyIds ?? []) admission.studyIds.add(id);
      admission.studyFocus = observation.studyFocus ?? admission.studyFocus;
      for (const id of observation.groupIds ?? []) admission.groupIds.add(id);
      admission.nativeVersions.push(...(observation.nativeVersions ?? []).filter(ref => !admission.nativeVersions.some(other =>
        other.source.nativeId === ref.source.nativeId && other.version === ref.version)));
      return observation;
    }));
    const finalCtx = delivery ? await delivery.refresh() : ctx;
    return authorized(finalCtx, async (client, member, scope) => {
      await lockThread(client, scope);
      const currentTurn = (await client.query<Turn>(`SELECT * FROM cowriter_v2_turns WHERE ${inThread} AND id=$4`, [...scope, input.id])).rows[0]!;
      if (currentTurn.state !== 'running') {
        const recorded = await client.query(`UPDATE cowriter_v2_turns SET usage=$5 WHERE ${inThread} AND id=$4 AND usage IS NULL`,
          [...scope, input.id, usage]);
        if (recorded.rowCount && usage.complete) await client.query('UPDATE provider_budgets SET charged_tokens=greatest(0,charged_tokens-$3+$4) WHERE church_id=$1 AND period=$2',
          [scope[0], admission.period, reservation, usage.inputTokens + usage.outputTokens]);
        return (await visibleTurns(client, member, scope, [currentTurn]))[0];
      }
      if (usage.complete) await client.query('UPDATE provider_budgets SET charged_tokens=greatest(0,charged_tokens-$3+$4) WHERE church_id=$1 AND period=$2',
        [scope[0], admission.period, reservation, usage.inputTokens + usage.outputTokens]);
      try {
        await verifyReferences(client, member, scope);
      } catch (error) {
        if (!(error instanceof ApiError) || !['study_unavailable', 'group_unavailable', 'source_changed'].includes(error.code)) throw error;
        const visible: TurnResult = { ...recovery, text: 'A study or source changed while I was preparing your reply. Reload the current material and try again.' };
        const safeResult: StoredResult = { visible, studyIds: [] };
        const updated = await client.query<Turn>(`UPDATE cowriter_v2_turns SET state='failed',result=$5,usage=$6 WHERE ${inThread} AND id=$4 RETURNING *`,
          [...scope, input.id, safeResult, { ...usage, failure: error.code }]);
        await addEvent(client, scope, input.id, 'failed');
        return (await visibleTurns(client, member, scope, updated.rows))[0];
      }
      if (delivery && usage.failure === 'lookup_limit' && resumeReads.length && !input.retryOf && !input.regenerateOf && !admission.pendingRevision) {
        await queueIntelligenceTask(client, [...scope, input.id], {
          domain: 'conversation', capability: 'continue', version: 1,
          payload: { reads: resumeReads.map(({ name, input }) => ({ name, input })) },
        }, delivery.sessionHash);
        const queued: StoredResult = { visible: { status: 'succeeded', effectState: 'none', citations: [],
          text: 'I’m continuing the research in the background. You can leave and return to this conversation.' },
          studyIds: [], resumeReads };
        const { rows } = await client.query<Turn>(`UPDATE cowriter_v2_turns SET result=$5,usage=$6 WHERE ${inThread} AND id=$4 RETURNING *`,
          [...scope, input.id, queued, usage]);
        await addEvent(client, scope, input.id, 'continuing');
        return (await visibleTurns(client, member, scope, rows))[0];
      }
      if (!delivery) signal.throwIfAborted();
      if (acceptRevision && delivery) {
        const proposal = (await client.query<Turn>(`SELECT * FROM cowriter_v2_turns WHERE ${inThread}
          AND ordinal<$4 AND state='completed' ORDER BY ordinal DESC LIMIT 1`, [...scope, currentTurn.ordinal])).rows[0];
        const priorResult = proposal?.result;
        const priorArtifact = priorResult?.artifact?.visible;
        const action = priorResult?.artifact?.action;
        if (proposal?.id === acceptRevision.id && priorResult && priorArtifact?.kind === 'revision.diff.v1' && (action?.kind === 'revision' || action?.kind === 'structural_revision')
          && priorArtifact.digest === acceptRevision.digest && !priorArtifact.receipt && Date.parse(priorArtifact.expiresAt) > Date.now()) {
          await client.query('SAVEPOINT cowriter_revision_effect');
          try {
            const [target] = await scopedStudies({ client, churchId: scope[0], member }, { id: action.contentId });
            demand(target, 404, 'study_unavailable', 'You no longer have access to edit that study.');
            priorArtifact.receipt = await applySectionRevision(client, scope, member, action);
            const text = action.kind === 'structural_revision'
              ? `I saved the proposed changes to “${priorArtifact.studyTitle}” as a new private draft revision.`
              : `I saved the ${priorArtifact.section} change to “${priorArtifact.studyTitle}” as a new private draft revision.`;
            priorResult.visible = { ...priorResult.visible, status: 'succeeded', effectState: 'committed', text, artifact: priorArtifact };
            await client.query(`UPDATE cowriter_v2_turns SET result=$5 WHERE ${inThread} AND id=$4`, [...scope, proposal.id, priorResult]);
            await addEvent(client, scope, proposal.id, 'committed');
            Object.assign(result, { status: 'succeeded', effectState: 'committed', text, artifact: priorArtifact });
            admission.studyFocus = action.contentId;
            await client.query('RELEASE SAVEPOINT cowriter_revision_effect');
          } catch (error) {
            if (!(error instanceof ApiError) || error.statusCode >= 500) throw error;
            await client.query('ROLLBACK TO SAVEPOINT cowriter_revision_effect');
            await client.query('RELEASE SAVEPOINT cowriter_revision_effect');
            Object.assign(result, { status: 'conflict', text: 'I couldn’t apply that proposal to the current draft. Ask for a fresh version and I can help you review it.' });
          }
        } else Object.assign(result, { status: 'conflict', text: 'That proposal is no longer current. I can prepare a fresh version for you.' });
      }
      const artifact = storedArtifact?.visible;
      if (artifact && 'digest' in artifact) artifact.digest = hash(canonical({ scope, id: input.id, artifact, action: storedArtifact?.action }));
      const final = result.status === 'recoverable_failure' ? 'failed' : 'completed';
      if (usage.failure || usage.recoveries) app.log.info({ turnId: input.id, ...usage }, 'Co-writer response recovery');
      const domains = [...new Set([...(usage.discovered ?? []), ...(usage.selected ?? []).flatMap(selection =>
        admission.catalog.find(entry => entry.name === selection.name)?.domain ?? [])])].slice(0, 3);
      const stored = { visible: result, artifact: storedArtifact, memory: admission.memory, studyIds: [...admission.studyIds], studyFocus: admission.studyFocus, domains,
        resumeReads: final === 'failed' ? resumeReads : undefined, groupIds: [...admission.groupIds],
        nativeVersions: admission.nativeVersions, imageVersions: admission.imageVersions } satisfies StoredResult;
      const updated = await client.query<Turn>(`UPDATE cowriter_v2_turns SET state=$5,result=$6,usage=$7 WHERE ${inThread} AND id=$4 AND state='running' RETURNING *`,
        [...scope, input.id, final, stored, usage]);
      if (updated.rowCount) await addEvent(client, scope, input.id, final);
      const row = updated.rows[0] ?? (await client.query<Turn>(`SELECT * FROM cowriter_v2_turns WHERE ${inThread} AND id=$4`, [...scope, input.id])).rows[0]!;
      return (await visibleTurns(client, member, scope, [row]))[0];
    });
  }

  tasks.register('conversation', 'continue', 1, ['workspace:read', 'ai:use'], z.object({ reads: z.array(z.object({ name: z.string(), input: z.unknown() })).min(1).max(4) }),
    async (key: TaskKey, payload, signal) => {
      const [churchId, actor, id, turnId] = key;
      const ctx: Context = { churchId, id, turnId, session: { userId: actor, displayName: '', csrfToken: '', privileged: true } };
      const input = await authorized(ctx, async (client, _member, scope) => {
        const row = (await client.query<Turn>(`SELECT input FROM cowriter_v2_turns WHERE ${inThread} AND id=$4 AND state='running'`, [...scope, turnId])).rows[0];
        demand(row, 409, 'turn_canceled', 'The message is no longer active.');
        return turnInput.parse(row.input);
      });
      const admission = await admit(ctx, input, payload.reads);
      if (admission.period) await generate(ctx, input, admission, signal);
    });

  app.get(thread + '/turns/:turnId/retry-input', async request => {
    const ctx = await context(request);
    return authorized(ctx, async (client, _member, scope) => {
      await lockThread(client, scope);
      const turn = (await client.query<Turn>(`SELECT * FROM cowriter_v2_turns WHERE ${inThread} AND id=$4`, [...scope, ctx.turnId])).rows[0];
      demand(turn && (['interrupted', 'canceled', 'failed'].includes(turn.state) || regenAvailable(turn)),
        404, 'retry_unavailable', 'This message is unavailable for retry.');
      return turn.input;
    });
  });

  app.post(thread + '/turns/:turnId/dismiss', async request => {
    const ctx = await context(request, true);
    return authorized(ctx, async (client, _member, scope) => {
      await lockThread(client, scope);
      const row = (await client.query<Turn>(`SELECT * FROM cowriter_v2_turns WHERE ${inThread} AND id=$4 AND state='completed'`, [...scope, ctx.turnId])).rows[0];
      const proposal = row?.result?.artifact?.visible;
      demand(row?.result && proposal?.kind === 'revision.diff.v1' && !proposal.receipt, 409, 'proposal_unavailable', 'This proposal is no longer pending.');
      row.result.artifact = undefined;
      row.result.visible = { status: 'succeeded', effectState: 'none', text: 'Revision proposal dismissed.', citations: [] };
      await client.query(`UPDATE cowriter_v2_turns SET result=$5 WHERE ${inThread} AND id=$4`, [...scope, ctx.turnId, row.result]);
      return { dismissed: true };
    });
  });

  app.post(thread + '/turns/:turnId/cancel', async request => {
    const ctx = await context(request, true);
    const result = await authorized(ctx, async (client, _member, scope) => {
      await lockThread(client, scope);
      const updated = await client.query(`UPDATE cowriter_v2_turns SET state='canceled',result=NULL WHERE ${inThread} AND id=$4 AND state='running'`, [...scope, ctx.turnId]);
      if (updated.rowCount) {
        await client.query(`UPDATE intelligence_tasks SET state='canceled',settled_at=now(),payload='{}'::jsonb WHERE ${inThread} AND id=$4 AND state IN ('queued','running')`, [...scope, ctx.turnId]);
        await addEvent(client, scope, ctx.turnId!, 'canceled');
      }
      return { canceled: Boolean(updated.rowCount) };
    });
    if (result.canceled) activeGenerations.get(JSON.stringify([ctx.churchId, ctx.session.userId, ctx.id, ctx.turnId]))?.abort();
    return result;
  });

  app.post(thread + '/turns/:turnId/confirm', async request => {
    const ctx = await context(request, true);
    const { digest, sourceUseConfirmed } = z.strictObject({
      digest: z.string().regex(/^[a-f0-9]{64}$/), confirmed: z.literal(true), sourceUseConfirmed: z.literal(true).optional(),
    }).parse(request.body);
    return authorized(ctx, async (client, member, scope) => {
      await lockThread(client, scope);
      const row = (await client.query<Turn>(`SELECT * FROM cowriter_v2_turns WHERE ${inThread} AND id=$4 AND state='completed'`, [...scope, ctx.turnId])).rows[0];
      const proposal = row?.result?.artifact;
      const artifact = proposal?.visible;
      const action = proposal?.action;
      demand(row?.result && artifact && 'digest' in artifact && action && artifact.digest === digest,
        404, 'proposal_unavailable', 'This proposal is unavailable.');
      let targetAllowed = action.kind === 'batch' || action.kind === 'blank_drafts';
      for (const id of row.result.studyIds) {
        const [study] = await scopedStudies({ client, churchId: scope[0], member }, { id });
        demand(study, 404, 'proposal_unavailable', 'This proposal is unavailable.');
        if (action.kind !== 'batch' && action.kind !== 'blank_drafts' && study.id === action.contentId) targetAllowed = true;
      }
      demand(targetAllowed, 404, 'proposal_unavailable', 'This proposal is unavailable.');
      for (const id of row.result.groupIds ?? []) {
        demand((await manageableGroups(client, member, scope[0], id)).length, 404, 'proposal_unavailable', 'This proposal is unavailable.');
      }
      for (const ref of row.result.nativeVersions ?? []) {
        demand((await storedNativeSource(client, scope[0], member, ref.source))?.version === ref.version,
          409, 'source_changed', 'A source changed. Ask for a new preview.');
      }
      const imageVersions = await visibleImageVersions(client, scope, row.result.imageVersions?.map(ref => ref.id) ?? []);
      demand((row.result.imageVersions ?? []).every(ref => imageVersions.get(ref.id) === ref.version),
        409, 'source_changed', 'An image expired. Ask for a fresh proposal.');
      if (artifact.receipt) return artifact.receipt;
      const newer = await client.query(`SELECT 1 FROM cowriter_v2_turns WHERE ${inThread} AND ordinal>$4 AND state IN ('running','completed') LIMIT 1`, [...scope, row.ordinal]);
      demand(!newer.rowCount, 409, 'proposal_superseded', 'Ask for a fresh proposal after the newer conversation.');
      demand(Date.parse(artifact.expiresAt) > Date.now(), 409, 'proposal_expired', 'This proposal expired. Ask for a new preview.');
      let text: string;
      if (artifact.kind === 'draft.blank.v1' && action.kind === 'blank_drafts') {
        artifact.receipt = await createBlankDrafts({ client, churchId: scope[0], member }, action);
        row.result.studyIds.push(...artifact.receipt.drafts.map(draft => draft.contentId));
        row.result.studyFocus = artifact.receipt.drafts.length === 1 ? artifact.receipt.drafts[0]!.contentId : undefined;
        text = artifact.receipt.drafts.length === 1 ? 'I created a blank private study draft.' : 'I created the blank private study drafts.';
      } else if (artifact.kind === 'draft.batch.v1' && action.kind === 'batch') {
        demand(process.env.STUDY_COWRITER_V2_BATCH_ENABLED === 'true', 409, 'batch_disabled', 'Private draft generation is unavailable.');
        demand(action.grounding || sourceUseConfirmed, 422, 'batch_rights_required', 'Confirm permission to use the supplied sources in these private drafts.');
        workflowPermission(member);
        workflowRuntime();
        const sources = await loadBatchSources(client, member, scope, action.sourceIds);
        artifact.receipt = { ...await queueBatch(client, member, scope[0], action, sources), sourceUseConfirmedAt: sourceUseConfirmed ? new Date().toISOString() : undefined };
        await client.query(`UPDATE study_workflows SET expires_at=least(expires_at,
          (SELECT expires_at FROM cowriter_v2_threads WHERE ${identity} AND id=$3))
          WHERE church_id=$1 AND actor_id=$2 AND id=$4`, [...scope, artifact.receipt.workflowId]);
        text = 'The private drafts are queued.';
      } else if (artifact.kind === 'calendar.proposal.v1' && action.kind === 'move') {
        await checkConversationDate(client, scope[0], action.slotId, action.destinationDate, true);
        const { content, slot } = await lockStudy(client, scope[0], action.slotId);
        demand(slot.assignee_ids.includes(member.userId) && content.some(study => study.id === action.contentId && study.head_revision_id === action.baseRevisionId),
          409, 'stale_revision', 'The study changed. Ask for a fresh date change.');
        const effect = await applyCowriterAction(client, member, scope[0], action);
        demand(effect.kind === 'move' && 'slot' in effect.study, 500, 'receipt_unavailable', 'The date change could not be verified.');
        artifact.receipt = { slotId: effect.study.slot.id, etag: effect.study.slot.etag };
        text = 'The study date was moved. It needs renewed approval.';
      } else if (artifact.kind === 'review.request.v1' && action.kind === 'review') {
        demand(process.env.STUDY_COWRITER_V2_REVIEW_ENABLED === 'true', 409, 'review_disabled', 'Conversation review requests are unavailable.');
        const reviewer = (await client.query(`SELECT display_name FROM memberships WHERE church_id=$1 AND user_id=$2
          AND active AND capabilities @> ARRAY['workspace:read','content:approve']::text[] FOR SHARE`, [scope[0], action.approverId])).rows[0];
        demand(reviewer?.display_name === action.approverName, 409, 'approver_changed', 'This reviewer changed. Ask for a fresh preview.');
        const review = await submitStudyForReview(client, member, scope[0], action.contentId, action.etag, {
          revisionId: action.baseRevisionId, approverId: action.approverId, note: action.note,
        });
        artifact.receipt = { requestId: review.id, revisionId: review.revisionId };
        text = 'The request was sent to the selected reviewer. The study is awaiting their decision.';
      } else if (artifact.kind === 'group.assignment.v1' && action.kind === 'group') {
        demand(process.env.STUDY_COWRITER_V2_GROUPS_ENABLED === 'true', 409, 'group_disabled', 'Conversation group assignments are unavailable.');
        const [group] = await manageableGroups(client, member, scope[0], action.groupId, undefined, true);
        demand(group?.version === action.groupVersion && group.name === action.groupName, 409, 'group_changed', 'The group changed. Ask for a fresh preview.');
        const aggregate = await lockAggregate(client, scope[0], action.contentId, 'content');
        await requireEditor(client, aggregate, member);
        demand(aggregate.head_revision_id === action.baseRevisionId && !aggregate.live_publication_id
          && ['draft', 'changes_requested'].includes(aggregate.status), 409, 'stale_revision', 'The study changed. Ask for a fresh preview.');
        const existing = await client.query('SELECT 1 FROM ministry_group_studies WHERE church_id=$1 AND group_id=$2 AND content_id=$3',
          [scope[0], action.groupId, action.contentId]);
        demand(!existing.rowCount, 409, 'group_already_assigned', 'This study is already assigned to that group.');
        artifact.receipt = await assignGroupStudy(client, member, scope[0], action.groupId, action.contentId, false);
        text = 'The draft was assigned to the selected ministry group.';
      } else if (artifact.kind === 'publication.proposal.v1' && action.kind === 'publication') {
        demand(process.env.STUDY_COWRITER_V2_PUBLICATION_ENABLED === 'true'
          || action.audienceGroups?.length && process.env.STUDY_COWRITER_V2_GROUPS_ENABLED === 'true',
        409, 'publication_disabled', 'Use Study Studio for congregation-wide publication.');
        requireCapability(member, 'publication:schedule');
        await lockAggregate(client, scope[0], action.contentId, 'content');
        const approval = (await client.query(`SELECT 1 FROM approvals a JOIN memberships m ON (m.church_id,m.user_id)=(a.church_id,a.approver_id)
          WHERE a.church_id=$1 AND a.id=$2 AND a.aggregate_id=$3 AND a.revision_id=$4 AND m.active AND 'content:approve'=ANY(m.capabilities)
          FOR SHARE OF m`, [scope[0], action.approvalId, action.contentId, action.baseRevisionId])).rowCount;
        demand(approval, 409, 'approval_required', 'This revision needs current human approval.');
        if (action.mode === 'now') {
          const result = await publishApprovedStudy(client, member, scope[0], action.contentId, action.etag, action.baseRevisionId, action.approvalId);
          artifact.receipt = { publicationId: result.publicationId };
          text = `The approved revision was published to ${artifact.audience}.`;
        } else {
          const schedule = await scheduleApprovedStudy(client, member, scope[0], action.contentId, action.etag, {
            revisionId: action.baseRevisionId, approvalId: action.approvalId,
            localDate: action.localDate, localTime: action.localTime, timeZone: action.timeZone,
          });
          artifact.receipt = { scheduleId: schedule.id, dueAt: schedule.dueAt };
          text = 'Publication is scheduled for the approved date and time.';
        }
      } else if (artifact.kind === 'image.task.v1' && action.kind === 'image_generation') {
        const aggregate = await lockAggregate(client, scope[0], action.contentId, 'content');
        demand(aggregate.head_revision_id === action.baseRevisionId && ['draft', 'changes_requested'].includes(aggregate.status)
          && !aggregate.live_publication_id, 409, 'stale_revision', 'The draft changed. Ask me to prepare a new image request.');
        const task = await queueStudyImage(client, member, scope[0], action.contentId, { prompt: action.prompt }, `cowriter:${ctx.turnId}`);
        artifact.receipt = { taskId: uuid.parse(task.id) };
        text = 'The image request is queued. You can follow its progress in Study Studio.';
      } else {
        demand(artifact.kind === 'revision.diff.v1' && (action.kind === 'revision' || action.kind === 'structural_revision'), 409, 'proposal_invalid', 'Ask for a fresh proposal.');
        artifact.receipt = await applySectionRevision(client, scope, member, action);
        text = action.kind === 'structural_revision' ? 'The proposed changes were saved as a new private draft revision.' : 'The section was saved as a new private draft revision.';
      }
      const queued = artifact.kind === 'draft.batch.v1' || artifact.kind === 'image.task.v1';
      row.result.visible = { ...row.result.visible, status: 'succeeded', effectState: queued ? 'staged' : 'committed', text, artifact };
      await client.query(`UPDATE cowriter_v2_turns SET result=$5 WHERE ${inThread} AND id=$4`, [...scope, ctx.turnId, row.result]);
      await addEvent(client, scope, ctx.turnId!, queued ? 'queued' : 'committed');
      return artifact.receipt;
    });
  });

  app.post(thread + '/turns/:turnId/batch/:command', async request => {
    const ctx = await context(request, true);
    const { command } = z.object({ command: z.enum(['cancel', 'retry']) }).parse(request.params);
    return authorized(ctx, async (client, member, scope) => {
      await lockThread(client, scope);
      workflowPermission(member);
      const row = (await client.query<Turn>(`SELECT * FROM cowriter_v2_turns WHERE ${inThread} AND id=$4`, [...scope, ctx.turnId])).rows[0];
      const artifact = row?.result?.artifact?.visible;
      demand(artifact?.kind === 'draft.batch.v1' && artifact.receipt, 404, 'batch_unavailable', 'This draft batch is unavailable.');
      const run = await workflowRun(client, scope[0], artifact.receipt.workflowId);
      if (command === 'cancel') {
        if (run.state !== 'canceled') await cancelWorkflow(client, member, run);
      } else {
        demand(process.env.STUDY_COWRITER_V2_BATCH_ENABLED === 'true', 409, 'batch_disabled', 'Private draft generation is unavailable.');
        demand(run.state === 'failed' || run.state === 'paused_conflict', 409, 'retry_unavailable', 'This batch is already active or settled.');
        const unknown = (await client.query("SELECT 1 FROM study_workflow_jobs WHERE church_id=$1 AND run_id=$2 AND state='submission_unknown'",
          [scope[0], run.id])).rowCount;
        demand(!unknown, 409, 'reconcile_first', 'A prior request has an unknown outcome. Review the linked workflow before retrying.');
        await retryWorkflow(client, member, run);
      }
      await reconcileBatches(client, scope);
      return { accepted: true };
    });
  });

  async function readEvents(request: FastifyRequest, after: number) {
    const ctx = await context(request);
    return authorized(ctx, async (client, _member, scope) => {
      await lockThread(client, scope);
      await interruptOldTurn(client, scope);
      await reconcileBatches(client, scope);
      return (await client.query<{ cursor: number; state: string; turnId: string }>(
        `SELECT cursor,state,turn_id AS "turnId" FROM cowriter_v2_events WHERE ${inThread} AND cursor>$4 ORDER BY cursor LIMIT 100`,
        [...scope, after])).rows;
    });
  }
  app.get(thread + '/events', async request => {
    const { after } = z.object({ after: cursor.default(0) }).parse(request.query);
    return { events: await readEvents(request, after) };
  });
  app.get(thread + '/stream', async (request, reply) => {
    const { after } = z.object({ after: cursor.default(0) }).parse(request.query);
    const initial = await readEvents(request, after);
    const abort = new AbortController();
    reply.raw.once('close', () => abort.abort());
    async function* stream() {
      if (!initial.length) yield ': connected\n\n';
      let last = after;
      let events = initial;
      for (let tick = 0; tick < 12 && !abort.signal.aborted; tick++) {
        for (const event of events) {
          last = event.cursor;
          yield `id: ${last}\ndata: ${JSON.stringify(event)}\n\n`;
        }
        if (tick > 0 && tick % 4 === 0) yield ': heartbeat\n\n';
        try {
          await setTimeout(1500, undefined, { signal: abort.signal });
          events = await readEvents(request, last);
        } catch { break; }
      }
    }
    return reply.type('text/event-stream; charset=utf-8').header('X-Accel-Buffering', 'no').send(Readable.from(stream()));
  });
  return tasks;
}
