// Mounted only into a one-off local fixture container, never into production apps.
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import pg from 'pg';

assert.equal(process.env.NODE_ENV,'test');assert.equal(process.env.EXTERNAL_SERVICES_ENABLED,'false');
const target=new URL(process.env.MIGRATION_DATABASE_URL??'');
assert.equal(target.hostname,'host.docker.internal');assert.equal(target.port,'54349');
assert.match(target.pathname,/^\/gather_g02_stage_[a-f0-9]{32}$/);
const mode=process.argv[2];assert.ok(['baseline','verify'].includes(mode));
const digest=value=>createHash('sha256').update(value).digest('hex');
const expected=JSON.parse(await readFile('./stage-checksums.json','utf8'));
const client=new pg.Client({connectionString:target.href});
async function preservedState(){
  const churches=(await client.query('SELECT id,slug,name,time_zone,reading_policy FROM churches ORDER BY id')).rows;
  const memberships=(await client.query('SELECT church_id,user_id,capabilities,active FROM memberships ORDER BY church_id,user_id')).rows;
  const counts=(await client.query('SELECT (SELECT count(*)::int FROM series) AS series,(SELECT count(*)::int FROM slots) AS slots,(SELECT count(*)::int FROM aggregates) AS aggregates')).rows[0];
  return {hash:digest(JSON.stringify({churches,memberships,counts})),churches:churches.length,memberships:memberships.length,counts};
}
try{
  await client.connect();
  if(mode==='baseline'){
    assert.equal((await client.query("SELECT count(*)::int AS count FROM pg_tables WHERE schemaname='public'")).rows[0].count,0,'Refuse to replace any existing schema');
    const files=(await readdir('./dist/migrations')).filter(n=>n.endsWith('.sql')&&n<'049').sort();assert.equal(files.length,48);
    await client.query('CREATE TABLE schema_migrations(name text PRIMARY KEY,applied_at timestamptz NOT NULL DEFAULT now(),checksum text)');
    for(const name of files){
      const bytes=await readFile('./dist/migrations/'+name),entry=expected.migrations.find(v=>v.name===name);
      assert.ok(entry&&entry.status==='applied-production');assert.equal(digest(bytes),entry.sha256);
      await client.query('BEGIN');try{await client.query(bytes.toString('utf8'));await client.query('INSERT INTO schema_migrations(name,checksum) VALUES($1,$2)',[name,entry.sha256]);await client.query('COMMIT');}catch(error){await client.query('ROLLBACK');throw error;}
    }
    const {seed}=await import('./dist/src/infrastructure/seed.js');await seed(target.href);
    await client.query("UPDATE churches SET reading_policy='public' WHERE id='10000000-0000-4000-8000-000000000001' AND slug='grace'");
  }
  const applied=(await client.query('SELECT name,checksum FROM schema_migrations ORDER BY name')).rows;
  assert.equal(applied.length,mode==='baseline'?48:49);
  for(const row of applied)assert.equal(row.checksum,expected.migrations.find(v=>v.name===row.name)?.sha256);
  if(mode==='verify'){
    assert.equal((await client.query("SELECT count(*)::int AS count FROM memberships WHERE capabilities && ARRAY['member-v2:configure','member-v2:publish']")).rows[0].count,0);
    assert.equal((await client.query('SELECT count(*)::int AS count FROM member_experience_configuration')).rows[0].count,0);
    for(const row of(await client.query("SELECT relrowsecurity,relforcerowsecurity FROM pg_class WHERE relname IN ('member_experience_configuration','member_experience_config_revisions')")).rows){assert.equal(row.relrowsecurity,true);assert.equal(row.relforcerowsecurity,true);}
  }
  console.log(JSON.stringify({mode,database:target.pathname.slice(1),appliedCount:applied.length,preservedState:await preservedState()}));
}finally{await client.end();}
