import { z } from 'zod';

const uuid = z.uuid();
export const maxThreadTurns = 200;
export const turnInput = z.strictObject({
  id: uuid,
  text: z.string().trim().min(1).max(3000),
  sourceIds: z.array(uuid).max(5).refine(ids => new Set(ids).size === ids.length).default([]),
  studyId: uuid.optional(),
  blockId: uuid.optional(),
  planId: uuid.optional(),
  retryOf: uuid.optional(),
  regenerateOf: uuid.optional(),
}).refine(input => !input.blockId || Boolean(input.studyId), 'A block requires a selected study.');

export const sourceInput = z.strictObject({
  id: uuid,
  name: z.string().trim().min(1).max(160),
  kind: z.enum(['text', 'markdown', 'pdf', 'docx', 'pptx', 'website']),
  rightsConfirmed: z.literal(true).optional(),
  excerpts: z.array(z.strictObject({
    location: z.string().trim().min(1).max(80),
    text: z.string().trim().min(1).max(6000),
  })).min(1).max(30).refine(parts => parts.reduce((size, part) => size + part.text.length, 0) <= 30_000),
  partial: z.boolean(),
});

const discussion = z.union([z.string().trim().min(1).max(350), z.array(z.string().trim().min(1).max(160)).min(1).max(4)
  .transform(items => items.join('\n')).pipe(z.string().max(350))]);
export const planDay = z.strictObject({
  date: z.iso.date(),
  title: z.string().trim().min(1).max(120),
  objective: z.string().trim().min(1).max(500),
  discussion,
  references: z.array(z.string().trim().min(1).max(100)).max(5).default([]),
});
export const plan = z.strictObject({
  title: z.string().trim().min(1).max(120),
  audience: z.string().trim().min(1).max(120),
  days: z.array(planDay).min(1).max(7).refine(days => new Set(days.map(day => day.date)).size === days.length),
});
export const planDayRevision = z.strictObject({
  date: z.iso.date().optional(),
  position: z.union([z.number(), z.string().regex(/^[1-7]$/).transform(Number)]).pipe(z.number().int().min(1).max(7)).optional(),
  title: z.string().trim().min(1).max(120).optional(),
  planId: z.uuid().optional(),
  day: planDay.omit({ references: true }).partial().extend({ references: z.array(z.string().trim().min(1).max(100)).max(5).optional() }),
}).refine(({ date, position, title }) => Boolean(date || position || title), 'Identify one day by date, position or its exact title.');
export const decision = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('respond'), text: z.string().trim().min(1).max(4000) }),
  z.strictObject({ kind: z.literal('clarify'), text: z.string().trim().min(1).max(500) }),
  z.strictObject({ kind: z.literal('capability'), name: z.string().max(60), input: z.unknown() }),
  z.strictObject({ kind: z.literal('discover'), domain: z.string().min(1).max(60) }),
  z.strictObject({ kind: z.literal('collect'), calls: z.array(z.strictObject({ name: z.string().min(1).max(60), input: z.unknown() })).min(1).max(3) }),
  z.strictObject({ kind: z.literal('unsupported'), alternative: z.string().trim().max(400).optional() }),
]);
export type TurnInput = z.infer<typeof turnInput>;
export type SourceInput = z.infer<typeof sourceInput>;
const videoTime = z.number().int().min(0).max(180_000);
export const visualAnchor = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('scanned_page'), page: z.number().int().min(1).max(20) }),
  z.strictObject({ kind: z.literal('video_frame'), atMs: videoTime,
    sampleTimesMs: z.tuple([videoTime, videoTime, videoTime]).optional(),
  }).refine(value => !value.sampleTimesMs || value.atMs === value.sampleTimesMs[0]
    && value.sampleTimesMs[0] < value.sampleTimesMs[1] && value.sampleTimesMs[1] < value.sampleTimesMs[2]),
]);
export type VisualAnchor = z.infer<typeof visualAnchor>;
export type Plan = z.infer<typeof plan>;
export type Citation = { kind: 'scripture' | 'source' | 'study'; label: string; locator: string; quote?: string; slotId?: string };
export type DraftBatch = {
  kind: 'draft.batch.v1'; digest: string; plan: Plan; sourceNames: string[];
  localTime: string; timeZone: string; expiresAt: string;
  grounding?: 'verified_scripture'; planId?: string;
  receipt?: { workflowId: string; sourceUseConfirmedAt?: string };
  progress?: { state: string; canRetry: boolean; days: { date: string; state: string; slotId?: string; contentId?: string; revisionId?: string }[] };
};
export type Artifact = DraftBatch | { kind: 'plan.v1'; plan: Plan; basedOn?: string; groupId?: string } |
  { kind: 'video.clip.v1'; videoId: string; title: string; startSeconds: number; endSeconds: number; placement: 'after Scripture' | 'before discussion' | 'at the conclusion'; rationale: string } |
  { kind: 'publication.proposal.v1'; digest: string; mode: 'now' | 'schedule'; studyTitle: string; revisionId: string; audience: string; localDate: string; localTime: string; timeZone: string; expiresAt: string; receipt?: { publicationId?: string; scheduleId?: string; dueAt?: string } } |
  { kind: 'group.assignment.v1'; digest: string; studyTitle: string; groupName: string; revisionId: string; expiresAt: string; receipt?: { groupId: string; contentId: string } } |
  { kind: 'review.request.v1'; digest: string; studyTitle: string; revisionId: string; approverName: string; note: string; expiresAt: string; receipt?: { requestId: string; revisionId: string } } |
  { kind: 'revision.diff.v1'; digest: string; studyTitle: string; section: string; before: string; after: string; expiresAt: string;
    baseRevisionId?: string; changes?: { label: string; before?: string; after?: string }[]; receipt?: { revisionId: string } } |
  { kind: 'image.task.v1'; digest: string; studyTitle: string; slotId: string; prompt: string; expiresAt: string; receipt?: { taskId: string } } |
  { kind: 'draft.blank.v1'; digest: string; days: { date: string; time: string; zone: string; seriesTitle: string }[]; expiresAt: string;
    receipt?: { drafts: { date: string; slotId: string; contentId: string; revisionId: string }[] } } |
  { kind: 'calendar.proposal.v1'; digest: string; from: string; to: string; localTime: string; timeZone: string; expiresAt: string; receipt?: { slotId: string; etag: string } };
export type TurnResult = {
  status: 'succeeded' | 'clarification_required' | 'confirmation_required' | 'unsupported' | 'conflict' | 'recoverable_failure' | 'partial';
  effectState: 'none' | 'staged' | 'committed' | 'partial';
  text: string;
  citations: Citation[];
  alternativeDates?: string[];
  artifact?: Artifact;
};
