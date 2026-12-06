import type { PoolClient } from 'pg';
import { z } from 'zod';
import { ApiError, demand } from '../api/errors.js';
import type { Membership } from '../infrastructure/database.js';
import { resolveCivilTime } from '../integrations/time.js';
import { createContent } from './editorial.js';
import { lockStudy } from './study-lifecycle.js';
import { canonical } from './revisions.js';
import { createStudySlot } from './study-slot-creation.js';

export const blankDraftInput = z.strictObject({
  dates: z.array(z.iso.date()).min(1).max(7).refine(dates => dates.length === new Set(dates).size),
  series: z.string().trim().min(1).max(160).optional(),
  localTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).default('09:00'),
});
type Scope = { client: PoolClient; churchId: string; member: Membership; studyId?: string };
type Input = z.infer<typeof blankDraftInput>;
export type BlankAction = { kind: 'blank_drafts'; input: Input; contextStudyId?: string; days: Awaited<ReturnType<typeof previewBlankDrafts>> };

export async function previewBlankDrafts({ client, churchId, member, studyId }: Scope, input: Input) {
  const existing = await client.query<{ slotId: string; planId: string; headId: string; date: string; time: string; zone: string; hasDraft: boolean; assigned: boolean; seriesId: string; seriesTitle: string }>(`
    SELECT s.id AS "slotId", p.id AS "planId", p.head_revision_id AS "headId",s.local_date::text AS date,
      s.local_time AS time,s.time_zone AS zone,(s.assignee_ids @> ARRAY[$3]::text[]) AS assigned,
      EXISTS(SELECT 1 FROM aggregates a WHERE a.church_id=s.church_id AND a.slot_id=s.id AND a.kind='content') AS "hasDraft",
      s.series_id AS "seriesId",ser.title AS "seriesTitle"
    FROM slots s JOIN series ser ON (ser.church_id,ser.id)=(s.church_id,s.series_id)
    JOIN aggregates p ON (p.church_id,p.slot_id,p.kind)=(s.church_id,s.id,'plan')
    WHERE s.church_id=$1 AND s.local_date=ANY($2::date[]) AND s.deleted_at IS NULL AND s.withdrawn_at IS NULL`,
  [churchId, input.dates, member.userId]);
  const needsSlot = input.dates.some(date => !existing.rows.some(slot => slot.date === date));
  let series: { id: string; title: string; zone: string } | undefined;
  if (needsSlot) {
    demand(member.capabilities.includes('series:manage') && member.capabilities.includes('plans:edit'), 403, 'capability_restricted',
      'I can create a draft on an empty day assigned to you. A calendar manager can assign an open day first.');
    const seriesReference = input.series ?? await scopeStudySeries();
    const options = (await client.query<{ id: string; title: string; zone: string }>(`
      SELECT id,title,time_zone AS zone FROM series WHERE church_id=$1
      AND ($2::text IS NULL OR id::text=$2 OR lower(title)=lower($2)) ORDER BY week_anchor DESC,id LIMIT 6`,
    [churchId, seriesReference])).rows;
    demand(options.length === 1, 422, 'draft_series_required', options.length
      ? `Which series should hold these drafts? ${options.map(option => option.title).join(', ')}.`
      : 'I couldn’t match a study series. Which existing series should hold these drafts?');
    series = options[0];
  }
  return input.dates.map(date => {
    const slot = existing.rows.find(item => item.date === date);
    if (slot) {
      demand(slot.assigned && !slot.hasDraft && (!input.series || [slot.seriesId, slot.seriesTitle.toLowerCase()].includes(input.series.toLowerCase())),
        409, 'calendar_conflict', `I can’t create a blank draft on ${date}. Choose an empty day assigned to you or another available date.`);
      return { date, time: slot.time.slice(0, 5), zone: slot.zone, seriesId: slot.seriesId, seriesTitle: slot.seriesTitle,
        slotId: slot.slotId, planId: slot.planId, headId: slot.headId };
    }
    resolveCivilTime({ localDate: date, localTime: input.localTime, zone: series!.zone });
    return { date, time: input.localTime, zone: series!.zone, seriesId: series!.id, seriesTitle: series!.title };
  });

  async function scopeStudySeries() {
    if (!studyId) return null;
    return (await client.query<{ id: string }>(`SELECT s.series_id AS id FROM aggregates a
      JOIN slots s ON (s.church_id,s.id)=(a.church_id,a.slot_id)
      WHERE a.church_id=$1 AND a.id=$2 AND a.kind='content' AND $3=ANY(s.assignee_ids)
      AND s.deleted_at IS NULL AND s.withdrawn_at IS NULL`, [churchId, studyId, member.userId])).rows[0]?.id ?? null;
  }
}

export async function createBlankDrafts(scope: Scope, action: BlankAction) {
  const { client, churchId, member } = scope;
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [`cowriter-blank:${churchId}`]);
  const days = await previewBlankDrafts({ ...scope, studyId: action.contextStudyId }, action.input);
  demand(canonical(days) === canonical(action.days), 409, 'calendar_conflict', 'The study calendar changed. Ask me to check those dates again.');
  const drafts = [];
  for (const day of days) {
    const slot = day.slotId && day.planId ? { slotId: day.slotId, planId: day.planId } :
      await createStudySlot(client, member, churchId, day.seriesId, { localDate: day.date, localTime: day.time, timeZone: day.zone, assigneeIds: [member.userId] }, false)
        .catch(error => { if (error?.code === '23505') throw new ApiError(409, 'calendar_conflict', 'That day was just reserved. Ask me to check the calendar again.'); throw error; });
    const locked = await lockStudy(client, churchId, slot.slotId);
    const { plan } = locked;
    demand(plan.id === slot.planId && (!day.headId || plan.head_revision_id === day.headId)
      && !locked.slot.deleted_at && !locked.slot.withdrawn_at && locked.slot.local_date.toISOString().slice(0, 10) === day.date
      && locked.slot.local_time.slice(0,5) === day.time && locked.slot.time_zone === day.zone,
    409, 'stale_revision', 'The study calendar changed. Ask me to check the current version.');
    demand(!locked.content.length, 409, 'calendar_conflict', 'A study draft already exists on that day.');
    const draft = await createContent(client, plan, member);
    drafts.push({ date: day.date, slotId: slot.slotId, contentId: draft.id, revisionId: draft.headRevisionId });
  }
  return { drafts };
}
