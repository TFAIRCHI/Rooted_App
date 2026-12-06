import type { PoolClient } from 'pg';
import { ApiError } from '../api/errors.js';
import { resolveCivilTime } from '../integrations/time.js';

export async function checkConversationDate(client: PoolClient, churchId: string, slotId: string, date: string, lock = false) {
  if (lock) await client.query(`SELECT series.id FROM series JOIN slots ON (slots.church_id,slots.series_id)=(series.church_id,series.id)
    WHERE slots.church_id=$1 AND slots.id=$2 FOR UPDATE OF series`, [churchId, slotId]);
  // Return date occupancy only. Other series can use the same calendar date.
  const { rows } = await client.query<{ date: string; time: string; zone: string; available: boolean }>(`
    SELECT candidate.day::date::text AS date, source.local_time AS time, source.time_zone AS zone,
      source.local_date <> candidate.day::date AND NOT EXISTS (
        SELECT 1 FROM slots other WHERE other.church_id=source.church_id AND other.series_id=source.series_id
        AND other.local_date=candidate.day::date AND other.id<>source.id AND other.deleted_at IS NULL AND other.withdrawn_at IS NULL
      ) AS available
    FROM slots source CROSS JOIN generate_series($3::date::timestamp,$3::date::timestamp + interval '14 days',interval '1 day') candidate(day)
    WHERE source.church_id=$1 AND source.id=$2 ORDER BY candidate.day`, [churchId, slotId, date]);
  const available = rows.filter(row => {
    if (!row.available) return false;
    try { resolveCivilTime({ localDate: row.date, localTime: row.time, zone: row.zone }); return true; }
    catch { return false; }
  });
  if (available[0]?.date === date) return;
  const alternativeDates = available.slice(0, 3).map(row => row.date);
  throw new ApiError(409, 'calendar_conflict',
    alternativeDates.length
      ? `That date is unavailable for this series. I checked these alternatives: ${alternativeDates.join(', ')}. Which works for you?`
      : 'That date is unavailable for this series. What other date would work for you?',
    { alternativeDates });
}
