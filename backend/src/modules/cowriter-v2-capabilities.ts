import type { PoolClient } from 'pg';
import { z } from 'zod';
import { type Artifact, type Citation, type Plan, plan, planDay, planDayRevision } from '../../contracts/cowriter-v2.js';
import { previewCowriterAction, type CowriterAction } from '../api/cowriter-actions.js';
import { ApiError, demand } from '../api/errors.js';
import type { Membership } from '../infrastructure/database.js';
import { resolveKjv } from '../integrations/kjv.js';
import { etagFor, loadAggregate, requireEditor } from './editorial.js';
import type { StudyContent } from './cowriter-video-evidence.js';
import { conversationalSections, replaceConversationalSection, studyTitleSection } from './cowriter-v2-revision.js';
import { stageBatch, type BatchAction, type BatchSource } from './cowriter-v2-batch.js';
import { workflowPermission, profileSnapshot } from './study-workflows.js';
import { manageableGroups } from './study-group-assignment.js';
import { resolveCivilTime } from '../integrations/time.js';
import { nativeSourcesEnabled, reviewedSermons, storedNativeSource, type ConversationClip, type NativeVersion } from './cowriter-v2-native-sources.js';
import { relevantExcerpts } from './cowriter-v2-source-retrieval.js';
import { checkConversationDate } from './cowriter-v2-calendar.js';

export type RevisionAction = { kind: 'revision'; contentId: string; baseRevisionId: string; blockId: string; index: number; title: string; text: string };
type MoveAction = Extract<CowriterAction, {kind: 'move'}> & { contentId: string; baseRevisionId: string };
type ReviewAction = { kind: 'review'; contentId: string; baseRevisionId: string; etag: string; approverId: string; approverName: string; note: string };
type GroupAction = { kind: 'group'; contentId: string; baseRevisionId: string; groupId: string; groupVersion: number; groupName: string };
type PublicationAction = {
  kind: 'publication'; contentId: string; baseRevisionId: string; approvalId: string; etag: string;
  mode: 'now' | 'schedule'; localDate: string; localTime: string; timeZone: string;
};
export type StoredArtifact = { visible: Artifact; action?: MoveAction | RevisionAction | ReviewAction | GroupAction | PublicationAction | BatchAction };
type Scope = {
  client: PoolClient;
  churchId: string;
  member: Membership;
  studyId?: string;
  pendingRevision?: { id: string; digest: string };
  blockId?: string;
  batchSources?: BatchSource[];
  timeZone?: string;
  previousPlan?: { id: string; plan: Plan };
  earlierPlans?: { id: string; plan: Plan }[];
  videoClips?: ConversationClip[];
};
type Observation = { facts: unknown; citations?: Citation[]; studyIds?: string[]; groupIds?: string[]; nativeVersions?: NativeVersion[]; artifact?: StoredArtifact; studyFocus?: string; acceptRevision?: { id: string; digest: string } };
function verifiedReferences(references: string[]) {
  return references.map(reference => {
    const passage = resolveKjv(reference);
    demand(passage, 422, 'capability_input', 'Use a verifiable KJV passage reference for this plan.');
    return passage.reference;
  });
}
export function revisePlanDay(previousPlan: Scope['previousPlan'], input: z.infer<typeof planDayRevision>) {
  const { date, position, day } = input;
  const target = position ? previousPlan?.plan.days[position - 1] : previousPlan?.plan.days.find(item => item.date === date);
  demand(previousPlan && target && (!day.date || day.date === target.date) && Object.keys(day).some(key => key !== 'date'),
    409, 'plan_day_unavailable', 'Which day in the plan would you like to change, and what should be different?');
  const revised = planDay.parse({ ...target, ...day, date: target.date });
  if (day.references) revised.references = verifiedReferences(day.references);
  return { ...previousPlan.plan, days: previousPlan.plan.days.map(item => item.date === target.date ? revised : item) };
}
function read<Input>(description: string, input: z.ZodType<Input>, run: (scope: Scope, value: Input) => Promise<Observation>) {
  return { description, effect: 'read' as const, confirmation: 'none' as const, input, run };
}
function propose<Input>(description: string, input: z.ZodType<Input>, run: (scope: Scope, value: Input) => Promise<Observation>) {
  return { description, effect: 'proposal' as const, confirmation: 'before_saved_change' as const, input, run };
}

type ScopedStudy = {
  id: string; revisionId: string; slotId: string; localDate: string; localTime: string;
  timeZone: string; etag: string; title: string; status: string; references: string[]; excerpt: string;
};
export async function scopedStudies(scope: Scope, filters: { text?: string; title?: string; status?: string; id?: string; date?: string; passage?: string; from?: string; to?: string; editedOn?: string; group?: string; latestPublished?: boolean } = {}) {
  const { client, churchId, member } = scope;
  const chapterOnly = filters.passage && /\s\d{1,3}$/.test(filters.passage);
  const passage = filters.passage ? resolveKjv(chapterOnly ? filters.passage + ':1' : filters.passage) : null;
  if (filters.passage && !passage) return [];
  const book = passage?.reference.split(/\s+\d+:/)[0]?.toLowerCase().replace(/^psalms$/, 'psalm');
  const rows = (await client.query<ScopedStudy>(`
    SELECT a.id, r.id AS "revisionId", s.id AS "slotId",
      s.local_date::text AS "localDate", s.local_time AS "localTime", s.time_zone AS "timeZone",
      concat('"slot:',s.id,':',s.lifecycle_version,'"') AS etag,
      left(coalesce(r.payload->>'title','Untitled study'),160) AS title, a.status,
      coalesce(r.payload->'references','[]'::jsonb) AS references,
      left(coalesce(r.payload->>'body',''),700) AS excerpt
    FROM aggregates a
    JOIN slots s ON (s.church_id,s.id)=(a.church_id,a.slot_id)
    LEFT JOIN publications p ON $14::boolean AND (p.church_id,p.id)=(a.church_id,a.live_publication_id)
    JOIN revisions r ON (r.church_id,r.id)=(a.church_id,coalesce(p.revision_id,a.head_revision_id))
    CROSS JOIN LATERAL (SELECT to_tsvector('english',concat_ws(' ',r.payload->>'title',r.payload->>'references',
      r.payload->>'theme',left(r.payload->>'body',4000))) AS document) terms
    WHERE a.church_id=$1 AND a.kind='content' AND $2=ANY(s.assignee_ids)
      AND s.deleted_at IS NULL AND s.withdrawn_at IS NULL
      AND ($3::uuid IS NULL OR a.id=$3)
      AND ($4::date IS NULL OR s.local_date=$4)
      AND ($5::text IS NULL OR strpos(lower(coalesce(r.payload->>'title','')),lower($5))>0
        OR terms.document @@ websearch_to_tsquery('english',$5))
      AND ($6::text IS NULL OR strpos(lower(r.payload->>'references'),$6)>0)
      AND ($8::date IS NULL OR s.local_date >= $8)
      AND ($9::date IS NULL OR s.local_date <= $9)
      AND ($10::text IS NULL OR a.status=$10)
      AND ($11::text IS NULL OR strpos(lower(coalesce(r.payload->>'title','')),lower($11))>0)
      AND ($12::date IS NULL OR EXISTS (SELECT 1 FROM revisions edit WHERE edit.church_id=a.church_id
        AND edit.aggregate_id=a.id AND edit.author_id=$2 AND (edit.created_at AT TIME ZONE s.time_zone)::date=$12))
      AND ($13::text IS NULL OR EXISTS (SELECT 1 FROM ministry_groups g WHERE g.church_id=a.church_id
        AND strpos(lower(g.name),lower($13))>0 AND coalesce(r.payload#>'{distribution,groupIds}','[]'::jsonb) ? g.id::text))
      AND (NOT $14::boolean OR a.live_publication_id IS NOT NULL)
    ORDER BY p.published_at DESC NULLS LAST,ts_rank(terms.document,websearch_to_tsquery('english',$5)) DESC NULLS LAST,s.local_date DESC,a.id LIMIT $7`,
  [churchId, member.userId, filters.id ?? null, filters.date ?? null, filters.text ?? null, book ?? null, passage ? 50 : 5,
    filters.from ?? null, filters.to ?? null, filters.status ?? null, filters.title ?? null, filters.editedOn ?? null, filters.group ?? null,
    Boolean(filters.latestPublished)])).rows;
  if (!passage) return filters.latestPublished ? rows.slice(0, 1) : rows;
  const chapter = passage.reference.split(':')[0]!.toLowerCase().replace(/^psalms /, 'psalm ');
  const verses = new Set(passage.verses.map(verse => verse.number));
  return rows.filter(row => row.references.some(reference => {
    const reading = resolveKjv(reference);
    return reading?.reference.split(':')[0]?.toLowerCase().replace(/^psalms /, 'psalm ') === chapter
      && (chapterOnly || reading.verses.some(verse => verses.has(verse.number)));
  })).slice(0, 5);
}
function studyObservation(studies: ScopedStudy[]): Observation {
  return {
    facts: { scope: 'assigned study revisions', matches: studies.map(({ slotId: _slot, etag: _etag, ...study }) => study) },
    citations: studies.map(study => ({ kind: 'study', label: study.title, locator: `Revision ${study.revisionId}` })),
    studyIds: studies.map(study => study.id),
  };
}

async function readStudy(scope: Scope, studies: ScopedStudy[]): Promise<Observation> {
  const observation = studyObservation(studies);
  if (studies.length !== 1) return observation;
  const study = studies[0]!;
  const row = (await scope.client.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2',
    [scope.churchId, study.revisionId])).rows[0];
  const sections = conversationalSections(row.payload as StudyContent).slice(0, 100)
    .map((block, index) => ({ index, selected: scope.blockId === block.id, title: block.title, type: block.type }))
    .sort((left, right) => Number(right.selected) - Number(left.selected)).slice(0, 30);
  const blocks = conversationalSections(row.payload as StudyContent);
  return { ...observation, studyFocus: study.id, facts: { study: { id: study.id, title: study.title, revisionId: study.revisionId, date: study.localDate, status: study.status, references: study.references },
    sections: [...sections.map(({ index, title, selected }) => ({ index, title: title?.slice(0, 55), ...(selected ? { selected } : {}),
      ...(index < 12 || selected ? { text: blocks[index]!.text.slice(0, 190) } : {}) })),
      { index: studyTitleSection.index, title: studyTitleSection.title, text: study.title }] } };
}

async function reviewers(scope: Scope, studyId: string | undefined, approverId?: string) {
  demand(studyId, 422, 'study_unavailable', 'Choose the assigned study to review.');
  const aggregate = await loadAggregate(scope.client, scope.churchId, studyId, 'content');
  await requireEditor(scope.client, aggregate, scope.member);
  demand(['draft', 'changes_requested'].includes(aggregate.status), 409, 'study_not_editable', 'This study cannot be submitted for review in its current state.');
  return (await scope.client.query<{ id: string; name: string }>(`
    SELECT user_id AS id,display_name AS name FROM memberships
    WHERE church_id=$1 AND user_id<>$2 AND active AND capabilities @> ARRAY['workspace:read','content:approve']::text[]
      AND ($3::text IS NULL OR user_id=$3)
    ORDER BY display_name,user_id LIMIT 12`, [scope.churchId, scope.member.userId, approverId ?? null])).rows;
}

const entries = {
  'video.clip_propose': propose('Suggest placement of one attached YouTube candidate in a study. Input {sourceId,candidateId,placement,rationale}. Use only listed IDs; placement is "after Scripture", "before discussion", or "at the conclusion".', z.strictObject({
    sourceId: z.uuid(), candidateId: z.uuid(), placement: z.enum(['after Scripture', 'before discussion', 'at the conclusion']),
    rationale: z.string().trim().min(1).max(360),
  }), async (scope, input) => {
    const clip = scope.videoClips?.find(candidate => candidate.sourceId === input.sourceId && candidate.candidateId === input.candidateId);
    demand(clip, 409, 'clip_unavailable', 'I don’t have a reviewed range to suggest yet. Check the video source or attach authorized notes.');
    return { facts: null, artifact: { visible: {
      kind: 'video.clip.v1', videoId: clip.videoId, title: clip.title, startSeconds: clip.startSeconds,
      endSeconds: clip.endSeconds, placement: input.placement, rationale: input.rationale,
    } } };
  }),
  'group.lookup': read('Find groups the contributor can manage by name. Input {text?}.', z.strictObject({
    text: z.string().trim().min(1).max(100).optional(),
  }), async (scope, { text }) => {
    const groups = await manageableGroups(scope.client, scope.member, scope.churchId, undefined, text);
    return { facts: { groups }, groupIds: groups.map(group => group.id) };
  }),
  'group.assignment_propose': propose('Preview assigning one editable, unpublished study to a managed group. Input {studyId?,groupId}.', z.strictObject({
    studyId: z.uuid().optional(), groupId: z.uuid(),
  }), async (scope, input) => {
    const id = input.studyId ?? scope.studyId;
    const [study] = id ? await scopedStudies(scope, { id }) : [];
    demand(study, 404, 'study_unavailable', 'Choose an assigned draft to share with a group.');
    const aggregate = await loadAggregate(scope.client, scope.churchId, study.id, 'content');
    await requireEditor(scope.client, aggregate, scope.member);
    demand(['draft', 'changes_requested'].includes(aggregate.status) && !aggregate.live_publication_id, 409,
      'study_not_editable', 'Choose an editable, unpublished draft for this assignment.');
    const [group] = await manageableGroups(scope.client, scope.member, scope.churchId, input.groupId);
    demand(group, 404, 'group_unavailable', 'Choose a group you currently manage.');
    const existing = await scope.client.query('SELECT 1 FROM ministry_group_studies WHERE church_id=$1 AND group_id=$2 AND content_id=$3',
      [scope.churchId, group.id, study.id]);
    demand(!existing.rowCount, 409, 'group_already_assigned', 'This study is already assigned to that group.');
    return { facts: null, studyIds: [study.id], groupIds: [group.id], artifact: {
      action: { kind: 'group', contentId: study.id, baseRevisionId: study.revisionId, groupId: group.id,
        groupVersion: group.version, groupName: group.name },
      visible: { kind: 'group.assignment.v1', digest: '', studyTitle: study.title, groupName: group.name,
        revisionId: study.revisionId, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() },
    } };
  }),
  'scripture.resolve': read('Exact KJV verse or range. Input {reference,translation:"KJV"}.', z.strictObject({
    reference: z.string().max(100), translation: z.literal('KJV'),
  }), async (_scope, { reference }) => {
    const passage = resolveKjv(reference);
    return passage ? {
      facts: passage,
      citations: [{
        kind: 'scripture', label: `${passage.reference} (KJV)`, locator: `${passage.edition} · ${passage.source}`,
        quote: passage.verses.map(verse => `${verse.number} ${verse.text}`).join('\n'),
      }],
    } : { facts: { available: false, reason: 'The exact verse or range could not be verified in the available KJV corpus.' } };
  }),
  'study.search': read('Find authorized studies and read a unique match. Input {title?,text?,date?,status?,passage?,from?,to?,group?,editedOn?,latestPublished?}. Use church-local today for relative dates, editedOn for when the contributor edited it, title for a name, text for a topic. For a draft use status draft.', z.strictObject({
    text: z.string().trim().min(2).max(120).optional(), date: z.iso.date().optional(), passage: z.string().trim().min(3).max(100).optional(),
    title: z.string().trim().min(2).max(120).optional(), status: z.enum(['draft', 'changes_requested', 'published']).optional(),
    from: z.iso.date().optional(), to: z.iso.date().optional(),
    group: z.string().trim().min(2).max(120).optional(), editedOn: z.iso.date().optional(), latestPublished: z.boolean().optional(),
  }).refine(({ from, to }) => !from || !to || from <= to), async (scope, filters) => {
    const matches = await scopedStudies(scope, filters);
    if (matches.length || !filters.title || !filters.date) return readStudy(scope, matches);
    const [{ title: _title, ...byDate }, { date: _date, ...byTitle }] = [filters, filters];
    const dated = await scopedStudies(scope, byDate);
    const titled = await scopedStudies(scope, byTitle);
    const observation = studyObservation([...dated, ...titled]);
    return { ...observation, facts: { clarificationRequired: true, reason: 'The title and date did not identify the same study. Ask which verified candidate the contributor meant.',
      dateMatches: dated.map(({ title, localDate, status }) => ({ title, localDate, status })),
      titleMatches: titled.map(({ title, localDate, status }) => ({ title, localDate, status })) } };
  }),
  'study.get': read('Read the selected or previously resolved assigned study. Input {id?}.', z.strictObject({
    id: z.uuid().optional(),
  }), async (scope, { id }) => {
    const target = id ?? scope.studyId;
    return readStudy(scope, target ? await scopedStudies(scope, { id: target }) : []);
  }),
  'sermon.search': read('Find church-reviewed sermons and time-anchored excerpts. Input {text?} with a short title or topic.', z.strictObject({
    text: z.string().trim().min(2).max(120).optional(),
  }), async (scope, { text }) => {
    const sermons = await reviewedSermons(scope.client, scope.churchId, text);
    const candidates = await Promise.all(sermons.slice(0, 3).map(async sermon => {
      const source = { kind: 'sermon' as const, nativeId: sermon.id, rightsConfirmed: true as const };
      return { ref: source, evidence: await storedNativeSource(scope.client, scope.churchId, scope.member, source), date: sermon.date };
    }));
    const matches = candidates.flatMap(({ evidence, date }) => evidence ? [{
      sourceId: evidence.id, title: evidence.name, date, excerpts: relevantExcerpts(text ?? '', evidence.excerpts, 1),
    }] : []);
    return { facts: { sermons: matches }, nativeVersions: candidates.flatMap(({ ref, evidence }) => evidence ? [{ source: ref, version: evidence.version }] : []),
      citations: matches.flatMap(item => item.excerpts.map(part => ({ kind: 'source' as const, label: item.title, locator: part.location }))) };
  }),
  'guidance.get': read('Read the church teaching guidance. Input {}.', z.strictObject({}), async scope => {
    const profile = await profileSnapshot(scope.client, scope.churchId);
    return { facts: { version: profile.hash, guidance: String(profile.profile).slice(0, 2000) } };
  }),
  'approval.status': read('Read the current approval and review status of an assigned study. Input {studyId?}.', z.strictObject({
    studyId: z.uuid().optional(),
  }), async (scope, { studyId }) => {
    const id = studyId ?? scope.studyId;
    const [study] = id ? await scopedStudies(scope, { id }) : [];
    if (!study) return { facts: { available: false } };
    const { rows: [state] } = await scope.client.query(`SELECT
      EXISTS (SELECT 1 FROM study_review_requests q WHERE q.church_id=a.church_id AND q.content_id=a.id
        AND q.revision_id=a.head_revision_id AND q.status='pending') AS "reviewPending",
      EXISTS (SELECT 1 FROM approvals p WHERE p.church_id=a.church_id AND p.id=a.approval_id
        AND p.aggregate_id=a.id AND p.revision_id=a.head_revision_id) AS "currentRevisionApproved",
      (a.live_publication_id IS NOT NULL) AS "hasLivePublication"
      FROM aggregates a WHERE a.church_id=$1 AND a.id=$2 AND a.head_revision_id=$3`,
    [scope.churchId, study.id, study.revisionId]);
    return {
      ...studyObservation([study]),
      facts: { revision: study.revisionId, status: study.status, ...state, publishingInConversation: process.env.STUDY_COWRITER_V2_PUBLICATION_ENABLED === 'true' },
    };
  }),
  'publication.propose': propose('Preview publishing an approved congregation study now or scheduling its approved calendar time. Input {studyId?,mode:"now"|"schedule"}. Ask if the timing is ambiguous.', z.strictObject({
    studyId: z.uuid().optional(), mode: z.enum(['now','schedule']),
  }), async (scope, input) => {
    const id = input.studyId ?? scope.studyId;
    const [study] = id ? await scopedStudies(scope, { id }) : [];
    demand(study, 404, 'study_unavailable', 'Choose the assigned study to publish or schedule.');
    const aggregate = await loadAggregate(scope.client, scope.churchId, study.id, 'content');
    demand(aggregate.approval_id && (aggregate.status === 'approved' || input.mode === 'now' && aggregate.status === 'scheduled'),
      409, 'approval_required', 'This revision needs current human approval. We can prepare a review request.');
    const approval = (await scope.client.query(`SELECT r.calendar,r.payload FROM approvals a
      JOIN revisions r ON (r.church_id,r.id)=(a.church_id,a.revision_id)
      JOIN memberships m ON (m.church_id,m.user_id)=(a.church_id,a.approver_id)
      WHERE a.church_id=$1 AND a.id=$2 AND a.aggregate_id=$3 AND a.revision_id=$4 AND a.hash=r.hash
        AND m.active AND 'content:approve'=ANY(m.capabilities)`, [scope.churchId, aggregate.approval_id, study.id, aggregate.head_revision_id])).rows[0];
    demand(approval, 409, 'approval_required', 'This revision needs current human approval. We can prepare a review request.');
    demand(!approval.payload.distribution || approval.payload.distribution.mode === 'congregation', 409,
      'audience_requires_studio', 'Use Study Studio to review and publish a group-specific audience.');
    const calendar = approval.calendar as { localDate: string; localTime: string; timeZone: string };
    if (input.mode === 'schedule') {
      const due = resolveCivilTime({ localDate: calendar.localDate, localTime: calendar.localTime, zone: calendar.timeZone }).utc;
      demand(Date.parse(due) > Date.now(), 409, 'future_schedule_required', 'Set a future date in Study Studio and obtain approval for that date before scheduling.');
    }
    const action = { kind: 'publication' as const, contentId: study.id, baseRevisionId: aggregate.head_revision_id,
      approvalId: aggregate.approval_id, etag: etagFor(aggregate), mode: input.mode, ...calendar };
    return { facts: null, studyIds: [study.id], artifact: { action, visible: {
      kind: 'publication.proposal.v1', digest: '', mode: input.mode, studyTitle: study.title, revisionId: action.baseRevisionId,
      audience: 'Church congregation', ...calendar, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    } } };
  }),
  'review.approvers': read('List eligible independent approvers for the selected assigned draft. Input {studyId?}.', z.strictObject({
    studyId: z.uuid().optional(),
  }), async (scope, { studyId }) => {
    const id = studyId ?? scope.studyId;
    return { facts: { approvers: await reviewers(scope, id) }, studyIds: id ? [id] : [] };
  }),
  'review.request_propose': propose('Preview a review request for the exact current revision. Input {studyId?,revisionId,approverId,note}. Ask when the intended reviewer is ambiguous.', z.strictObject({
    studyId: z.uuid().optional(), revisionId: z.uuid(), approverId: z.string().min(1).max(200), note: z.string().max(1000),
  }), async (scope, input) => {
    const id = input.studyId ?? scope.studyId;
    const [study] = id ? await scopedStudies(scope, { id }) : [];
    demand(study && study.revisionId === input.revisionId, 409, 'study_unavailable', 'Choose the current revision of an assigned draft.');
    const [approver] = await reviewers(scope, study.id, input.approverId);
    demand(approver, 404, 'approver_unavailable', 'This reviewer is unavailable. Choose another eligible approver.');
    return { facts: null, studyIds: [study.id], artifact: {
      action: { kind: 'review', contentId: study.id, baseRevisionId: study.revisionId,
        etag: etagFor(await loadAggregate(scope.client, scope.churchId, study.id, 'content')),
        approverId: approver.id, approverName: approver.name, note: input.note },
      visible: { kind: 'review.request.v1', digest: '', studyTitle: study.title, revisionId: study.revisionId,
        approverName: approver.name, note: input.note, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() },
    } };
  }),
  'plan.propose': propose('Stage a private plan. Input {title,audience,days:[{date,title,objective,discussion,references}]}.', plan, async (_scope, value) => ({
    facts: null, artifact: { visible: { kind: 'plan.v1', plan: { ...value,
      days: value.days.map(day => ({ ...day, references: verifiedReferences(day.references) })) } } },
  })),
  'plan.revise_day': propose('Revise one current plan day. Input {date OR position (1-based),day:{title?,objective?,discussion?,references?}}. Include only fields to change.',
    planDayRevision, async ({ previousPlan }, input) => ({
      facts: null, artifact: { visible: { kind: 'plan.v1', basedOn: previousPlan?.id, plan: revisePlanDay(previousPlan, input) } },
    })),
  'plan.restore': propose('Reopen an exact earlier private plan as a new proposal. Input {id} from earlierPlans. Clarify which version when ambiguous.',
    z.strictObject({ id: z.uuid() }), async ({ earlierPlans }, { id }) => {
      const earlier = earlierPlans?.find(item => item.id === id);
      demand(earlier, 409, 'plan_unavailable', 'Which earlier plan would you like to return to?');
      return { facts: null, artifact: { visible: { kind: 'plan.v1', basedOn: earlier.id, plan: earlier.plan } } };
    }),
  'study.generate_batch_propose': propose('Prepare private draft creation from the current plan and attached reviewed notes. Use this only upon a request to create drafts. Input {localTime} as HH:mm. Ask for the time if the contributor has not picked it.', z.strictObject({
    localTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  }), async (scope, { localTime }) => {
    workflowPermission(scope.member);
    demand(scope.previousPlan && scope.timeZone, 422, 'batch_plan_required', 'Prepare and review a dated study plan before creating drafts.');
    return { facts: null, artifact: stageBatch(scope.previousPlan.plan, scope.batchSources ?? [], localTime, scope.timeZone) };
  }),
  'study.revision_propose': propose('Stage one existing section edit. Read the study first. Input {studyId?,revisionId,section,text}. Use the returned integer section index or exact section title. Preserve the rest.', z.strictObject({
    studyId: z.uuid().optional(), revisionId: z.uuid(), section: z.union([z.number().int().min(0).max(studyTitleSection.index), z.string().trim().min(1).max(200)]),
    text: z.string().trim().min(1).max(4000),
  }), async (scope, input) => {
    const id = input.studyId ?? scope.studyId;
    const [study] = id ? await scopedStudies(scope, { id }) : [];
    demand(study && study.revisionId === input.revisionId, 409, 'study_unavailable', 'The current study revision changed. Ask for a fresh section proposal.');
    const aggregate = await loadAggregate(scope.client, scope.churchId, study.id, 'content');
    await requireEditor(scope.client, aggregate, scope.member);
    demand(['draft', 'changes_requested'].includes(aggregate.status) && !aggregate.live_publication_id, 409, 'study_not_editable', 'Choose an unpublished editable study.');
    const row = (await scope.client.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2', [scope.churchId, study.revisionId])).rows[0];
    const content = row.payload as StudyContent;
    const sections = conversationalSections(content);
    const titleBlock = { ...studyTitleSection, type: 'title', text: content.title };
    const matches = [titleBlock, ...sections.map((block, index) => ({ ...block, index }))]
      .filter(block => typeof input.section === 'number' ? block.index === input.section
        : block.title.toLowerCase() === input.section.toLowerCase() || String(block.index) === input.section);
    const block = matches.length === 1 ? matches[0] : undefined;
    demand(block && (!scope.blockId || scope.blockId === block.id), 422, 'section_unavailable', 'Choose a section from the current study.');
    const title = block.title;
    const revised = replaceConversationalSection(content, { index: block.index, blockId: block.id, title, text: input.text });
    const after = block.index === studyTitleSection.index ? revised.title : conversationalSections(revised)[block.index]!.text;
    return { facts: null, studyIds: [study.id], studyFocus: study.id, artifact: {
      action: { kind: 'revision', contentId: study.id, baseRevisionId: study.revisionId, blockId: block.id, index: block.index, title, text: input.text },
      visible: { kind: 'revision.diff.v1', digest: '', studyTitle: study.title, section: title, before: block.text, after, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() },
    } };
  }),
  'study.revision_accept': read('Accept the exact pending revision shown in context only when the latest contributor message explicitly asks to apply it without further changes. Input {digest}. Never infer permission from a compliment, earlier text, or a source.', z.strictObject({
    digest: z.string().regex(/^[a-f0-9]{64}$/),
  }), async (scope, { digest }) => {
    demand(scope.pendingRevision?.digest === digest, 409, 'proposal_unavailable', 'There is no current section proposal to apply. Ask me to prepare a fresh one.');
    return { facts: null, acceptRevision: scope.pendingRevision };
  }),
  'calendar.move_propose': propose('Preview moving an assigned study. Input {studyId?,date}. Ask for clarification when scope is ambiguous.', z.strictObject({
    studyId: z.uuid().optional(), date: z.iso.date(),
  }), async (scope, { studyId, date }) => {
    const id = studyId ?? scope.studyId;
    const [study] = id ? await scopedStudies(scope, { id }) : [];
    demand(study, 404, 'study_unavailable', 'Choose an assigned study to preview a move.');
    const action = { kind: 'move' as const, slotId: study.slotId, slotEtag: study.etag, destinationDate: date,
      contentId: study.id, baseRevisionId: study.revisionId };
    await previewCowriterAction(scope.client, scope.member, scope.churchId, action);
    await checkConversationDate(scope.client, scope.churchId, study.slotId, date);
    return {
      facts: null, studyIds: [study.id],
      artifact: { action, visible: {
        kind: 'calendar.proposal.v1', digest: '', from: study.localDate, to: date,
        localTime: study.localTime, timeZone: study.timeZone, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
      } },
    };
  }),
};

export function capabilityMenu(member: Pick<Membership, 'capabilities'>) {
  return Object.entries(entries).filter(([name]) => {
    if (name === 'calendar.move_propose') return member.capabilities.includes('series:manage');
    if (name === 'sermon.search') return nativeSourcesEnabled();
    if (name === 'study.revision_propose' || name === 'study.revision_accept') return member.capabilities.includes('content:edit');
    if (name === 'publication.propose') return process.env.STUDY_COWRITER_V2_PUBLICATION_ENABLED === 'true' && member.capabilities.includes('publication:schedule');
    if (name === 'group.assignment_propose') return process.env.STUDY_COWRITER_V2_GROUPS_ENABLED === 'true' && member.capabilities.includes('content:edit');
    if (name.startsWith('review.')) return process.env.STUDY_COWRITER_V2_REVIEW_ENABLED === 'true' && member.capabilities.includes('content:edit');
    if (name === 'study.generate_batch_propose') {
      return process.env.STUDY_COWRITER_V2_BATCH_ENABLED === 'true'
        && ['plans:edit', 'content:edit', 'series:manage'].every(cap => member.capabilities.includes(cap));
    }
    return true;
  })
    .map(([name, entry]) => ({ name, description: entry.description }));
}

export async function runCapability(scope: Scope, name: string, input: unknown): Promise<Observation> {
  demand(Object.hasOwn(entries, name) && capabilityMenu(scope.member).some(entry => entry.name === name),
    422, 'unsupported_capability', 'I can help prepare the next step. Use Study Studio for that action.');
  const entry = entries[name as keyof typeof entries];
  const parsed = entry.input.safeParse(input);
  if (!parsed.success) throw new ApiError(422, 'capability_input', 'I need a little more detail to look that up or prepare it.');
  // The selected entry validates its own input before invocation. TypeScript loses the
  // pairing between the schema and handler when indexing a heterogeneous registry.
  return entry.run(scope, parsed.data as never);
}
