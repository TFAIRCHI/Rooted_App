import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import type {FastifyInstance} from 'fastify';
import {tenantRoutes} from './tenant-boundary.js';
import {requireCapability,type Database,type Membership} from '../infrastructure/database.js';
import type {config} from '../infrastructure/config.js';
import {demand} from './errors.js';
import {audit} from '../modules/editorial.js';
import type {PoolClient} from 'pg';
const uuid=z.string().uuid(),name=z.string().trim().min(1).max(120);
const manages=(member:Membership)=>member.capabilities.includes('memberships:manage');
async function managesGroup(client:PoolClient,member:Membership,churchId:string,groupId:string){
 if(manages(member))return;
 const leader=await client.query('SELECT 1 FROM ministry_group_members gm JOIN church_people p ON p.church_id=gm.church_id AND p.id=gm.person_id WHERE gm.church_id=$1 AND gm.group_id=$2 AND gm.leader AND p.active AND p.user_id=$3',[churchId,groupId,member.userId]);
 demand(leader.rowCount,403,'group_scope','You can manage only groups you lead');
}

export async function peopleRoutes(app:FastifyInstance,database:Database,settings:ReturnType<typeof config>){
 const routes=tenantRoutes(app,database,settings);
 routes.get('/distribution-groups',async({client,member,churchId})=>{
  requireCapability(member,'workspace:read');
  const churchAuthority=member.capabilities.some(capability=>['memberships:manage','publication:schedule','series:manage'].includes(capability));
  return {items:(await client.query(`SELECT g.id,g.name,m.name AS ministry,
   (SELECT count(DISTINCT p.user_id)::int FROM ministry_group_members gm JOIN church_people p ON p.church_id=gm.church_id AND p.id=gm.person_id JOIN memberships account ON account.church_id=p.church_id AND account.user_id=p.user_id AND account.active WHERE gm.church_id=g.church_id AND gm.group_id=g.id AND p.active) AS account_count
   FROM ministry_groups g JOIN ministries m ON m.church_id=g.church_id AND m.id=g.ministry_id WHERE g.church_id=$1 AND g.active AND ($2 OR EXISTS(SELECT 1 FROM ministry_group_members gm JOIN church_people p ON p.church_id=gm.church_id AND p.id=gm.person_id WHERE gm.church_id=g.church_id AND gm.group_id=g.id AND gm.leader AND p.active AND p.user_id=$3)) ORDER BY g.name`,[churchId,churchAuthority,member.userId])).rows};
 });
 routes.get('/people',async({client,member,churchId})=>{
  requireCapability(member,'workspace:read');
  const admin=manages(member);
  // Import login members lazily without creating duplicate recipient memberships or altering consent.
  if(admin)await client.query(`INSERT INTO church_people(church_id,id,display_name,user_id,active)
   SELECT m.church_id,gen_random_uuid(),m.display_name,m.user_id,m.active FROM memberships m
   WHERE m.church_id=$1 ON CONFLICT(church_id,user_id) DO UPDATE SET display_name=excluded.display_name,active=excluded.active`,[churchId]);
  const groups=(await client.query(`SELECT g.*,m.name AS ministry_name,
   (SELECT count(*)::int FROM ministry_group_members gm JOIN church_people p ON p.church_id=gm.church_id AND p.id=gm.person_id WHERE gm.church_id=g.church_id AND gm.group_id=g.id AND p.active) AS member_count,
   (SELECT count(*)::int FROM ministry_group_studies s WHERE s.church_id=g.church_id AND s.group_id=g.id) AS study_count,
   (SELECT count(*)::int FROM study_opens opened JOIN publications publication ON publication.church_id=opened.church_id AND publication.id=opened.publication_id
    JOIN ministry_group_studies assigned ON assigned.church_id=publication.church_id AND assigned.content_id=publication.content_id AND assigned.group_id=g.id
    WHERE opened.church_id=g.church_id AND opened.first_opened_at>now()-interval '28 days' AND EXISTS(SELECT 1 FROM ministry_group_members gm JOIN church_people person ON person.church_id=gm.church_id AND person.id=gm.person_id WHERE gm.church_id=g.church_id AND gm.group_id=g.id AND person.active AND person.user_id=opened.user_id)) AS study_opens
   FROM ministry_groups g JOIN ministries m ON m.church_id=g.church_id AND m.id=g.ministry_id WHERE g.church_id=$1
   AND ($2 OR EXISTS(SELECT 1 FROM ministry_group_members gm JOIN church_people p ON p.church_id=gm.church_id AND p.id=gm.person_id WHERE gm.church_id=g.church_id AND gm.group_id=g.id AND gm.leader AND p.active AND p.user_id=$3)) ORDER BY g.name`,[churchId,admin,member.userId])).rows;
  const people=(await client.query(`SELECT p.id,p.display_name,p.user_id,p.active FROM church_people p WHERE p.church_id=$1 AND ($2 OR EXISTS(
   SELECT 1 FROM ministry_group_members gm JOIN ministry_group_members lead ON lead.church_id=gm.church_id AND lead.group_id=gm.group_id JOIN church_people leader ON leader.church_id=lead.church_id AND leader.id=lead.person_id WHERE gm.church_id=p.church_id AND gm.person_id=p.id AND lead.leader AND leader.active AND leader.user_id=$3)) ORDER BY p.display_name`,[churchId,admin,member.userId])).rows;
  const memberships=(await client.query('SELECT group_id,person_id,leader FROM ministry_group_members WHERE church_id=$1 AND group_id=ANY($2::uuid[])',[churchId,groups.map(group=>group.id)])).rows;
  const assignments=(await client.query(`SELECT assigned.group_id,assigned.content_id,a.slot_id,r.payload->>'title' AS title,a.status,s.local_date::text,s.local_time,s.time_zone,(SELECT p.id FROM publications p WHERE p.church_id=a.church_id AND p.id=a.live_publication_id) AS publication_id FROM ministry_group_studies assigned JOIN aggregates a ON a.church_id=assigned.church_id AND a.id=assigned.content_id JOIN revisions r ON r.church_id=a.church_id AND r.id=a.head_revision_id JOIN slots s ON s.church_id=a.church_id AND s.id=a.slot_id WHERE assigned.church_id=$1 AND assigned.group_id=ANY($2::uuid[]) AND s.deleted_at IS NULL AND s.withdrawn_at IS NULL`,[churchId,groups.map(group=>group.id)])).rows;
  return {canManage:admin,groups,people,memberships,assignments,ministries:admin?(await client.query('SELECT id,name FROM ministries WHERE church_id=$1 ORDER BY name',[churchId])).rows:[]};
 });
 routes.command('/people',async({client,member,churchId,request})=>{
  requireCapability(member,'memberships:manage');
  const input=z.object({displayName:name,userId:z.string().min(1).max(200).optional(),contactId:uuid.optional()}).strict().parse(request.body);
  if(input.userId)demand((await client.query('SELECT 1 FROM memberships WHERE church_id=$1 AND user_id=$2 AND active',[churchId,input.userId])).rowCount,422,'member_unavailable','Choose an active member of this church');
  const id=randomUUID();await client.query('INSERT INTO church_people(church_id,id,display_name,user_id,contact_id) VALUES($1,$2,$3,$4,$5)',[churchId,id,input.displayName,input.userId??null,input.contactId??null]);
  await audit(client,churchId,member.userId,'people.created',id,{});return {status:201,body:{id}};
 });
 routes.command('/groups',async({client,member,churchId,request})=>{
  requireCapability(member,'memberships:manage');
  const input=z.object({name,ministry:name,description:z.string().max(2000).default('')}).strict().parse(request.body);
  const ministry=(await client.query('INSERT INTO ministries(church_id,id,name) VALUES($1,$2,$3) ON CONFLICT(church_id,name) DO UPDATE SET name=excluded.name RETURNING id',[churchId,randomUUID(),input.ministry])).rows[0];
  const id=randomUUID();await client.query('INSERT INTO ministry_groups(church_id,id,ministry_id,name,description) VALUES($1,$2,$3,$4,$5)',[churchId,id,ministry.id,input.name,input.description]);await audit(client,churchId,member.userId,'group.created',id,{});return {status:201,body:{id}};
 });
 routes.command('/groups/:id/members',async({client,member,churchId,id,request})=>{
  const input=z.object({personId:uuid,leader:z.boolean().default(false),remove:z.boolean().default(false)}).strict().parse(request.body);
  demand((await client.query('SELECT 1 FROM ministry_groups WHERE church_id=$1 AND id=$2 AND active FOR UPDATE',[churchId,id])).rowCount,404,'group_unavailable','Group unavailable');
  await managesGroup(client,member,churchId,id!);
  const current=(await client.query('SELECT leader FROM ministry_group_members WHERE church_id=$1 AND group_id=$2 AND person_id=$3',[churchId,id,input.personId])).rows[0];
  if(input.leader||current?.leader)requireCapability(member,'memberships:manage');
  demand((await client.query('SELECT 1 FROM church_people WHERE church_id=$1 AND id=$2 AND active',[churchId,input.personId])).rowCount,422,'person_unavailable','Choose an active person in this church');
  if(input.leader)demand((await client.query('SELECT 1 FROM church_people p JOIN memberships m ON m.church_id=p.church_id AND m.user_id=p.user_id WHERE p.church_id=$1 AND p.id=$2 AND m.active AND $3=ANY(m.capabilities)',[churchId,input.personId,'workspace:read'])).rowCount,422,'leader_login_required','A leader needs active church workspace access');
  if(input.remove)await client.query('DELETE FROM ministry_group_members WHERE church_id=$1 AND group_id=$2 AND person_id=$3',[churchId,id,input.personId]);
  else await client.query('INSERT INTO ministry_group_members(church_id,group_id,person_id,leader) VALUES($1,$2,$3,$4) ON CONFLICT(church_id,group_id,person_id) DO UPDATE SET leader=excluded.leader',[churchId,id,input.personId,input.leader]);
  await audit(client,churchId,member.userId,'group.membership_changed',id!,{personId:input.personId,remove:input.remove,leader:input.leader});return {status:200,body:{id}};
 });
 routes.command('/groups/:id/studies',async({client,member,churchId,id,request})=>{
  await managesGroup(client,member,churchId,id!);const input=z.object({contentId:uuid,remove:z.boolean().default(false)}).strict().parse(request.body);
  demand((await client.query("SELECT 1 FROM aggregates WHERE church_id=$1 AND id=$2 AND kind='content'",[churchId,input.contentId])).rowCount,404,'study_unavailable','Study unavailable');
  if(input.remove)await client.query('DELETE FROM ministry_group_studies WHERE church_id=$1 AND group_id=$2 AND content_id=$3',[churchId,id,input.contentId]);
  else await client.query('INSERT INTO ministry_group_studies(church_id,group_id,content_id,assigned_by) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[churchId,id,input.contentId,member.userId]);
  await audit(client,churchId,member.userId,'group.study_assigned',id!,{contentId:input.contentId,remove:input.remove});return {status:200,body:{id}};
 });
}
