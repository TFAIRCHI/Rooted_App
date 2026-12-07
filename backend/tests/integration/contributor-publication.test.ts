import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { migrate } from '../../src/infrastructure/migrate.js';
import { seed, graceId } from '../../src/infrastructure/seed.js';
import { currentReviewGraph, initialGraph, plannedGraph } from '../../src/modules/cowriter-orchestration.js';

test('existing contributors regain publication permission without changing readers or inactive accounts',async()=>{
  const url=new URL(process.env.TEST_MIGRATION_DATABASE_URL!);
  assert.ok(['localhost','127.0.0.1'].includes(url.hostname));
  const root=new pg.Client({connectionString:url.href});await root.connect();
  const name=`publication_${randomUUID().replaceAll('-','')}`;
  await root.query(`CREATE DATABASE ${name}`);url.pathname='/'+name;
  const client=new pg.Client({connectionString:url.href});
  try{
    await migrate(url.href);await seed(url.href);await client.connect();
    await client.query("UPDATE memberships SET capabilities=array_remove(capabilities,'publication:schedule') WHERE user_id='contributor'");
    await client.query("INSERT INTO memberships(church_id,user_id,display_name,capabilities,active) VALUES($1,'inactive','Inactive',ARRAY['workspace:read','content:edit'],false)",[graceId]);
    const sql=await readFile(new URL('../../migrations/043_contributor_publication.sql',import.meta.url),'utf8');
    await client.query('BEGIN');await client.query(sql);await client.query('COMMIT');
    const members=(await client.query('SELECT user_id,capabilities FROM memberships WHERE church_id=$1',[graceId])).rows;
    assert.ok(members.find(item=>item.user_id==='contributor').capabilities.includes('publication:schedule'));
    assert.ok(!members.find(item=>item.user_id==='member').capabilities.includes('publication:schedule'));
    assert.ok(!members.find(item=>item.user_id==='inactive').capabilities.includes('publication:schedule'));
    assert.equal((await client.query("SELECT count(*) FROM audit WHERE action='membership.contributor_publication_enabled'")).rows[0].count,'1');
    await client.query(sql);
    assert.equal((await client.query("SELECT count(*) FROM audit WHERE action='membership.contributor_publication_enabled'")).rows[0].count,'1');
  }finally{await client.end();await root.query(`DROP DATABASE ${name} WITH (FORCE)`);await root.end();}
});

test('co-writer review progress follows each current approval and resets on a new draft',()=>{
  const dates=['2026-11-16','2026-11-18','2026-11-20'];
  const mapping=dates.map((date,index)=>({date,contentId:`content-${index}`}));
  const graph=plannedGraph(initialGraph('Create three studies',true),dates).map(task=>({...task,state:task.id.startsWith('theology:')?'waiting_for_approval' as const:'completed' as const,artifactIds:['fixture']}));
  const current=mapping.map((item,index)=>({...item,status:index===0?'approved':'draft',approvalId:index===0?'approval':null}));
  const synced=currentReviewGraph(graph,mapping,current);
  assert.equal(synced.find(item=>item.id==='theology:2026-11-16')?.state,'completed');
  assert.equal(synced.filter(item=>item.state==='waiting_for_approval').length,2);
  assert.equal(currentReviewGraph(synced,mapping,current.map(item=>({...item,status:'draft',approvalId:null}))).find(item=>item.id==='theology:2026-11-16')?.state,'waiting_for_approval');
});
