import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { demand } from '../api/errors.js';
import { requireCapability, type Membership } from '../infrastructure/database.js';
import { resolveCivilTime } from '../integrations/time.js';
import { audit, notify } from './editorial.js';
import { blankPlan, insertRevision } from './revisions.js';

export async function createStudySlot(client: PoolClient, member: Membership, churchId: string, seriesId: string,
  calendar: { localDate: string; localTime: string; timeZone: string; assigneeIds: string[] }, notifyAssignment = true) {
  requireCapability(member, 'series:manage');
  resolveCivilTime({ localDate: calendar.localDate, localTime: calendar.localTime, zone: calendar.timeZone });
  demand((await client.query('SELECT 1 FROM series WHERE church_id=$1 AND id=$2 FOR UPDATE', [churchId, seriesId])).rowCount, 404, 'not_found', 'Series not found');
  for (const userId of calendar.assigneeIds) demand((await client.query(
    "SELECT 1 FROM memberships WHERE church_id=$1 AND user_id=$2 AND active AND 'plans:edit'=ANY(capabilities)", [churchId, userId])).rowCount,
  422, 'invalid_assignee', 'Assignees must be active church contributors');
  demand(new Set(calendar.assigneeIds).size === calendar.assigneeIds.length, 422, 'invalid_assignee', 'Assignees must be unique');
  const slotId = randomUUID(), planId = randomUUID();
  await client.query('INSERT INTO slots(church_id,id,series_id,local_date,local_time,time_zone,assignee_ids) VALUES($1,$2,$3,$4,$5,$6,$7)',
    [churchId, slotId, seriesId, calendar.localDate, calendar.localTime, calendar.timeZone, calendar.assigneeIds]);
  await client.query("INSERT INTO aggregates(church_id,id,kind,slot_id) VALUES($1,$2,'plan',$3)", [churchId, planId, slotId]);
  const revisionId = await insertRevision(client, { churchId, aggregateId: planId, kind: 'plan', number: 1, authorId: member.userId,
    payload: blankPlan(), calendar: { localDate: calendar.localDate, localTime: calendar.localTime, timeZone: calendar.timeZone } });
  await client.query('UPDATE aggregates SET head_revision_id=$3 WHERE church_id=$1 AND id=$2', [churchId, planId, revisionId]);
  if (notifyAssignment) for (const userId of calendar.assigneeIds) await notify(client, churchId, userId, 'assignment', planId);
  await audit(client, churchId, member.userId, 'slot.created', slotId);
  return { slotId, planId };
}
