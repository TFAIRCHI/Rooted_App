import './config.js';
import pg from 'pg';
import { blankContent, blankPlan, insertRevision } from '../modules/revisions.js';
import { isolatedCowriterPreview, previewDatabase, previewOwners } from './cowriter-preview.js';

export const previewChurch = '10000000-0000-4000-8000-000000000021';
const series = '20000000-0000-4000-8000-000000000021';
const slot = '30000000-0000-4000-8000-000000000021';
const planId = '40000000-0000-4000-8000-000000000021';
const contentId = '50000000-0000-4000-8000-000000000021';
const permissions = ['workspace:read', 'ai:use', 'series:manage', 'plans:edit', 'content:edit'];

export async function seedCowriterPreview(url = process.env.MIGRATION_DATABASE_URL) {
  const owners = previewOwners();
  const [owner] = owners;
  if (!url || !isolatedCowriterPreview() || !owner || owners.size !== 1) throw new Error('A dedicated preview URL and one explicit owner are required');
  const pool = new pg.Pool({ connectionString: url });
  try {
    const client = await pool.connect();
    try {
      const target = await client.query('SELECT current_database() AS name');
      if (target.rows[0].name !== previewDatabase) throw new Error('Synthetic seed refused the database target');
      await client.query('BEGIN');
      await client.query("SELECT pg_advisory_xact_lock(hashtext('rooted-cowriter-preview-seed'))");
      const churches = await client.query('SELECT 1 FROM churches WHERE id<>$1 LIMIT 1', [previewChurch]);
      if (churches.rowCount) throw new Error('The preview database already has other church records');
      await client.query(`INSERT INTO churches(id,slug,name,time_zone)
        VALUES($1,'cowriter-evaluation','Synthetic Co-Writer Evaluation','America/New_York') ON CONFLICT (id) DO NOTHING`, [previewChurch]);
      await client.query(`INSERT INTO memberships(church_id,user_id,display_name,capabilities)
        VALUES($1,$2,'Preview Owner',$3) ON CONFLICT (church_id,user_id) DO UPDATE SET capabilities=excluded.capabilities,active=true`,
      [previewChurch, owner, permissions]);
      await client.query(`INSERT INTO provider_budgets(church_id,monthly_limit,period,profile_version,profile,rights_confirmed,transcription_second_limit)
        VALUES($1,500000,to_char(now() AT TIME ZONE 'UTC','YYYY-MM'),'synthetic-v1','Read the supplied KJV passage in context. Ask open questions and label application as a suggestion.',true,180)
        ON CONFLICT (church_id) DO NOTHING`, [previewChurch]);
      const siteCalendar = { localDate: '2026-11-11', localTime: '08:00', timeZone: 'America/New_York' };
      const inserted = await client.query(`INSERT INTO series(church_id,id,title,week_anchor,time_zone)
        VALUES($1,$2,'Synthetic prayer series',$3,$4) ON CONFLICT DO NOTHING RETURNING id`,
      [previewChurch, series, siteCalendar.localDate, siteCalendar.timeZone]);
      if (inserted.rowCount) {
        await client.query(`INSERT INTO slots(church_id,id,series_id,local_date,local_time,time_zone,assignee_ids)
          VALUES($1,$2,$3,$4,$5,$6,ARRAY[$7]::text[])`,
        [previewChurch, slot, series, siteCalendar.localDate, siteCalendar.localTime, siteCalendar.timeZone, owner]);
        const entries = [
          { id: planId, kind: 'plan' as const, payload: { ...blankPlan(), title: 'Prayer in a quiet place' } },
          { id: contentId, kind: 'content' as const, payload: { ...blankContent(), title: 'Prayer in a quiet place',
            body: 'This synthetic study discusses withdrawing to pray and listening with patience.', references: ['Luke 5:16'] } },
        ];
        for (const item of entries) {
          await client.query('INSERT INTO aggregates(church_id,id,kind,slot_id,plan_id) VALUES($1,$2,$3,$4,$5)',
            [previewChurch, item.id, item.kind, slot, item.kind === 'content' ? planId : null]);
          const revision = await insertRevision(client, { churchId: previewChurch, aggregateId: item.id, kind: item.kind,
            number: 1, authorId: owner, payload: item.payload, calendar: siteCalendar });
          await client.query('UPDATE aggregates SET head_revision_id=$3 WHERE church_id=$1 AND id=$2', [previewChurch, item.id, revision]);
        }
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  } finally { await pool.end(); }
}

if (/\/cowriter-preview-seed\.[tj]s$/.test(process.argv[1]?.replaceAll('\\', '/') ?? '')) {
  await seedCowriterPreview();
  console.log('Synthetic owner preview seeded');
}
