import pg from 'pg';import assert from 'node:assert/strict';import {readFile,writeFile} from 'node:fs/promises';
const db='gather_g03_stage_29e502b4491d41d195652b97e5199ff7';
const admin=new pg.Client({connectionString:'postgresql://postgres:v3_isolated_test_only@127.0.0.1:54350/'+db});
const runtime=new pg.Client({connectionString:'postgresql://gather_runtime:v3_runtime_isolated_test_only@127.0.0.1:54350/'+db});
try{
 await admin.connect();await runtime.connect();
 const manifest=JSON.parse(await readFile(new URL('./checksums.json',import.meta.url),'utf8'));
 const applied=(await admin.query('SELECT name,checksum FROM schema_migrations ORDER BY name')).rows;assert.equal(applied.length,50);for(const r of applied)assert.equal(r.checksum,manifest.migrations.find(x=>x.name===r.name)?.sha256);
 const role=(await runtime.query('SELECT current_user,rolsuper,rolbypassrls FROM pg_roles WHERE rolname=current_user')).rows[0];assert.equal(role.current_user,'gather_runtime');assert.equal(role.rolsuper,false);assert.equal(role.rolbypassrls,false);
 const tables=(await admin.query("SELECT relname,relrowsecurity,relforcerowsecurity,pg_get_userbyid(relowner) AS owner FROM pg_class WHERE relname IN ('member_experience_appearance_revisions','member_experience_homepage_bundles','member_experience_homepage_workspace','member_experience_homepage_reviews','member_experience_homepage_publications','member_experience_homepage_snapshots','member_experience_homepage_publication_head') ORDER BY relname")).rows;assert.equal(tables.length,7);for(const t of tables){assert.equal(t.relrowsecurity,true);assert.equal(t.relforcerowsecurity,true);assert.notEqual(t.owner,role.current_user);assert.equal((await runtime.query('SELECT count(*)::int AS n FROM '+t.relname)).rows[0].n,0);}
 let denied=false;try{await runtime.query("INSERT INTO member_experience_appearance_revisions(church_id,id,number,schema_version,author_id,payload,canonical_bytes,hash) VALUES('10000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000001',1,1,'morgan.admin','{}','{}',repeat('a',64))");}catch(e){assert.equal(e.code,'42501');denied=true;}assert.equal(denied,true);
 const report={database:db,checksums:'50/50 PASS',role,tables,unscopedReadsZero:true,unscopedWriteDenied42501:denied};await writeFile(new URL('./final-database.json',import.meta.url),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await admin.end();await runtime.end();}
