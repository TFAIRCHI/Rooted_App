import type { PoolClient } from 'pg';
import { demand } from '../api/errors.js';
import type { Membership } from '../infrastructure/database.js';
import { audit } from './editorial.js';

export const managesChurchGroups = (member: Membership) => member.capabilities.includes('memberships:manage');
const leadsGroup = `EXISTS (
  SELECT 1 FROM ministry_group_members gm
  JOIN church_people p ON (p.church_id,p.id)=(gm.church_id,gm.person_id)
  WHERE gm.church_id=g.church_id AND gm.group_id=g.id AND gm.leader AND p.active AND p.user_id=$3
)`;

export async function manageableGroups(client: PoolClient, member: Membership, churchId: string, id?: string, search?: string, lock = false) {
  return (await client.query<{ id: string; name: string; version: number }>(`
    SELECT g.id,g.name,g.version FROM ministry_groups g
    WHERE g.church_id=$1 AND g.active AND ($2 OR ${leadsGroup})
      AND ($4::uuid IS NULL OR g.id=$4) AND ($5::text IS NULL OR strpos(lower(g.name),lower($5))>0)
    ORDER BY g.name,g.id LIMIT 12 ${lock ? 'FOR UPDATE OF g' : ''}`,
  [churchId, managesChurchGroups(member), member.userId, id ?? null, search ?? null])).rows;
}

export async function managesGroup(client: PoolClient, member: Membership, churchId: string, groupId: string) {
  if (managesChurchGroups(member)) return;
  const leader = await client.query(`SELECT 1 FROM ministry_groups g WHERE g.church_id=$1 AND g.id=$2 AND ${leadsGroup}`,
    [churchId, groupId, member.userId]);
  demand(leader.rowCount, 403, 'group_scope', 'You can manage only groups you lead');
}

export async function assignGroupStudy(client: PoolClient, member: Membership, churchId: string, groupId: string, contentId: string, remove: boolean) {
  await managesGroup(client, member, churchId, groupId);
  demand((await client.query("SELECT 1 FROM aggregates WHERE church_id=$1 AND id=$2 AND kind='content'", [churchId, contentId])).rowCount,
    404, 'study_unavailable', 'Study unavailable');
  if (remove) await client.query('DELETE FROM ministry_group_studies WHERE church_id=$1 AND group_id=$2 AND content_id=$3', [churchId, groupId, contentId]);
  else await client.query('INSERT INTO ministry_group_studies(church_id,group_id,content_id,assigned_by) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING', [churchId, groupId, contentId, member.userId]);
  await audit(client, churchId, member.userId, 'group.study_assigned', groupId, { contentId, remove });
  return { groupId, contentId };
}
