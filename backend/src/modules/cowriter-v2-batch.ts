import { DateTime } from 'luxon';
import type { DraftBatch, Plan, TurnResult } from '../../contracts/cowriter-v2.js';
import type { WorkflowPlan, WorkflowSummary } from '../../contracts/study-workflow.js';
import type { PoolClient } from 'pg';
import { demand } from '../api/errors.js';
import type { Membership } from '../infrastructure/database.js';
import { resolveKjv } from '../integrations/kjv.js';
import { sourceReferences, validateWorkflowPlan } from '../integrations/study-workflow.js';
import { resolveCivilTime } from '../integrations/time.js';
import { canonical, hash } from './revisions.js';
import { confirmWorkflow, newWorkflow, workflowRun, workflowView } from './study-workflows.js';

export type BatchAction = { kind: 'batch'; sourceIds: string[]; sourceHash: string; localTime: string; timeZone: string; plan: WorkflowPlan };
export type BatchSource = { id: string; name: string; text: string };
export function sourceText(sources: BatchSource[]) {
  return sources.map(source => source.text).join('\n\n').slice(0, 18_000);
}

export function stageBatch(plan: Plan, sources: BatchSource[], localTime: string, timeZone: string) {
  const text = sourceText(sources);
  demand(sources.length && text, 422, 'batch_source_required', 'Attach reviewed notes with the Scripture references before preparing draft creation.');
  const refs = sourceReferences(text).filter(reference => resolveKjv(reference));
  demand(plan.days.every(day => day.references.length && day.references.every(reference => refs.includes(reference))),
    422, 'batch_reference_required', 'Every planned day needs a verified passage reference from the attached notes.');
  const days = [...plan.days].sort((a, b) => a.date.localeCompare(b.date));
  const start = DateTime.fromISO(days[0]!.date, { zone: timeZone });
  for (const day of days) resolveCivilTime({ localDate: day.date, localTime, zone: timeZone });
  const native = validateWorkflowPlan({
    theme: plan.title, progression: plan.title,
    weekStart: start.minus({ days: start.weekday % 7 }).toISODate(),
    direction: {
      audience: plan.audience, takeaway: plan.title, depth: 'Use the reviewed objective for each day.',
      translation: 'KJV', illustrations: '', application: 'Connect the passage to a practical step and an open-ended discussion.',
    },
    days: days.map(day => ({ date: day.date, title: day.title, objective: day.objective + '\nDiscussion prompt: ' + day.discussion, theme: plan.title, references: day.references })),
    questions: [], assumptions: [],
  }, refs, timeZone);
  const action: BatchAction = { kind: 'batch', sourceIds: sources.map(source => source.id), sourceHash: hash(text), localTime, timeZone, plan: native };
  const visible: DraftBatch = {
    kind: 'draft.batch.v1', digest: '', plan: { ...plan, days }, localTime, timeZone,
    sourceNames: sources.map(source => source.name), expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
  };
  return { action, visible };
}

export async function queueBatch(client: PoolClient, member: Membership, churchId: string, action: BatchAction, sources: BatchSource[]) {
  const text = sourceText(sources);
  demand(hash(text) === action.sourceHash, 409, 'source_changed', 'The reviewed source changed. Ask for a fresh preview.');
  const { rows: [church] } = await client.query('SELECT time_zone FROM churches WHERE id=$1 FOR SHARE', [churchId]);
  demand(church?.time_zone === action.timeZone, 409, 'time_zone_changed', 'The church time zone changed. Ask for a fresh preview.');
  const id = await newWorkflow(client, member, churchId, {
    batch: true, createNewSeries: true, assigneeId: member.userId, localTime: action.localTime,
    task: 'Prepare the confirmed private study drafts.', sourceText: text,
  }, new Date(), action.plan);
  const run = await workflowRun(client, churchId, id);
  await confirmWorkflow(client, member, run, { planHash: hash(canonical(action.plan)), sourceHash: run.source_hash, profileHash: run.profile_hash });
  return { workflowId: id };
}

export async function batchStatus(client: PoolClient, churchId: string, artifact: DraftBatch): Promise<TurnResult | null> {
  if (!artifact.receipt) return null;
  const available = (await client.query("SELECT 1 FROM study_workflows WHERE church_id=$1 AND id=$2 AND expires_at>now() AND state<>'erased'",
    [churchId, artifact.receipt.workflowId])).rowCount;
  if (!available) return null;
  const status = await workflowView(client, await workflowRun(client, churchId, artifact.receipt.workflowId));
  const days = artifact.plan.days.map(day => {
    const mapping = status.mapping.find(item => item.date === day.date);
    const job = status.jobs.findLast(job => job.kind === 'day' && job.date === day.date);
    if (mapping) return { date: day.date, state: 'draft saved', contentId: mapping.contentId, revisionId: mapping.revisionId };
    const states: Record<string, string> = { completed: 'staged', running: 'generating', pending: 'queued', failed: 'failed', canceled: 'canceled', submission_unknown: 'outcome unknown' };
    return { date: day.date, state: states[job?.state ?? ''] ?? 'waiting' };
  });
  const unknown = days.some(day => day.state === 'outcome unknown');
  const copy: Record<WorkflowSummary['state'], string> = {
    plan_queued: 'The plan is queued.', planning: 'The plan is being prepared.', direction_review: 'Review the study plan.',
    awaiting_generation_confirmation: 'The plan is awaiting confirmation.',
    queued: 'The private drafts are queued.', generating: 'The private drafts are being prepared.',
    paused_conflict: 'A study date needs attention. Your staged work is retained.',
    failed: unknown ? 'A provider request could not be verified. Review the linked workflow before trying that step again.'
      : 'Draft generation stopped. You can retry the eligible steps below.',
    canceled: 'Draft generation was canceled.',
    drafts_saved: 'The private drafts were saved for human review.',
    partially_completed: 'The batch needs attention. The details show which drafts were saved.',
    erased: 'The private workflow has expired or was removed.',
  };
  return {
    status: status.state === 'partially_completed' ? 'partial' : 'succeeded',
    effectState: status.mapping.length === days.length ? 'committed' : status.mapping.length ? 'partial' : 'staged',
    citations: [], text: copy[status.state], artifact: { ...artifact, progress: {
      state: status.state, days, canRetry: !unknown && ['failed', 'paused_conflict'].includes(status.state),
    } },
  };
}
