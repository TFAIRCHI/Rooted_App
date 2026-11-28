// Local fixture only: execute inside immutable G02/G03 image with this directory mounted.
import assert from 'node:assert/strict';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import pg from 'pg';
assert.equal(process.env.NODE_ENV,'test');
assert.equal(process.env.EXTERNAL_SERVICES_ENABLED,'false');
const target=new URL(process.env.MIGRATION_DATABASE_URL??'');
assert.equal(target.hostname,'host.docker.internal');assert.equal(target.port,'54350');
assert.match(target.pathname,/^\/gather_g03_stage_[a-f0-9]{32}$/);
const mode=process.argv[2];assert.ok(['baseline','verify'].includes(mode));
const digest=x=>createHash('sha256').update(x).digest('hex');
const expected=JSON.parse(await readFile('/stage/checksums.json','utf8'));
const client=new pg.Client({connectionString:target.href});
async function oldState(){
 const tables=(await client.query("SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename<>'schema_migrations' AND tablename NOT IN ('member_experience_appearance_revisions','member_experience_homepage_bundles','member_experience_homepage_workspace','member_experience_homepage_reviews','member_experience_homepage_publications','member_experience_homepage_snapshots','member_experience_homepage_publication_head') ORDER BY tablename")).rows;
 const result={};
 for(const {tablename} of tables){assert.match(tablename,/^[a-z_]+$/);const rows=(await client.query(`SELECT row_to_json(t)::text AS row FROM "${tablename}" t ORDER BY row_to_json(t)::text`)).rows.map(x=>x.row);result[tablename]={count:rows.length,sha256:digest(JSON.stringify(rows))};}
 return {hash:digest(JSON.stringify(result)),tables:result};
}
try{
 await client.connect();
 if(mode==='baseline'){
  assert.equal((await client.query("SELECT count(*)::int AS n FROM pg_tables WHERE schemaname='public'")).rows[0].n,0);
  const files=(await readdir('./dist/migrations')).filter(n=>n.endsWith('.sql')).sort();assert.equal(files.length,49);
  await client.query('CREATE TABLE schema_migrations(name text PRIMARY KEY,applied_at timestamptz NOT NULL DEFAULT now(),checksum text)');
  for(const name of files){const bytes=await readFile('./dist/migrations/'+name),entry=expected.migrations.find(x=>x.name===name);assert.ok(entry);assert.equal(digest(bytes),entry.sha256);await client.query('BEGIN');try{await client.query(bytes.toString('utf8'));await client.query('INSERT INTO schema_migrations(name,checksum) VALUES($1,$2)',[name,entry.sha256]);await client.query('COMMIT');}catch(e){await client.query('ROLLBACK');throw e;}}
  const {seed}=await import('/app/backend/dist/src/infrastructure/seed.js');await seed(target.href);
  await client.query("UPDATE churches SET reading_policy='public' WHERE id='10000000-0000-4000-8000-000000000001' AND slug='grace'");
 }
 const applied=(await client.query('SELECT name,checksum FROM schema_migrations ORDER BY name')).rows;assert.equal(applied.length,mode==='baseline'?49:50);
 for(const r of applied)assert.equal(r.checksum,expected.migrations.find(x=>x.name===r.name)?.sha256);
 const state=await oldState();
 if(mode==='verify'){
  const before=JSON.parse(await readFile('/stage/baseline-049.json','utf8'));assert.deepEqual(state,before.preservedState);
  const tables=(await client.query("SELECT relname,relrowsecurity,relforcerowsecurity FROM pg_class WHERE relname IN ('member_experience_appearance_revisions','member_experience_homepage_bundles','member_experience_homepage_workspace','member_experience_homepage_reviews','member_experience_homepage_publications','member_experience_homepage_snapshots','member_experience_homepage_publication_head') ORDER BY relname")).rows;assert.equal(tables.length,7);
  for(const t of tables){assert.equal(t.relrowsecurity,true);assert.equal(t.relforcerowsecurity,true);assert.equal((await client.query(`SELECT count(*)::int AS n FROM ${t.relname}`)).rows[0].n,0);}
  assert.equal((await client.query('SELECT count(*)::int AS n FROM member_experience_configuration')).rows[0].n,0);
  assert.equal((await client.query("SELECT count(*)::int AS n FROM memberships WHERE capabilities && ARRAY['member-v2:configure','member-v2:publish']")).rows[0].n,0);
 }
 const report={mode,database:target.pathname.slice(1),appliedCount:applied.length,migrationChecksums:applied,preservedState:state,oldStateUnchanged:mode==='verify',sevenNewTablesForcedRlsAndEmpty:mode==='verify',configurationRows:0,newCapabilityGrants:0};
 await writeFile('/stage/'+(mode==='baseline'?'baseline-049.json':'upgrade-050.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await client.end();}
