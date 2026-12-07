import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import pg from '/app/node_modules/pg/lib/index.js';
assert.equal(process.env.NODE_ENV,'test');assert.equal(process.env.EXTERNAL_SERVICES_ENABLED,'false');
const target=new URL(process.env.MIGRATION_DATABASE_URL??'');
assert.equal(target.hostname,'host.docker.internal');assert.equal(target.port,'54350');
assert.match(target.pathname,/^\/gather_cowriter_20261129_[a-f0-9]{32}$/);
const client=new pg.Client({connectionString:target.href});await client.connect();
try{
 assert.equal((await client.query("SELECT count(*)::int n FROM pg_tables WHERE schemaname='public'")).rows[0].n,0);
 const {migrate}=await import('/app/backend/dist/src/infrastructure/migrate.js');await migrate(target.href);
 const expected=JSON.parse(await readFile('/release/checksums.json','utf8')).migrations;
 const applied=(await client.query('SELECT name,checksum FROM schema_migrations ORDER BY name')).rows;
 assert.equal(applied.length,50);for(const entry of applied)assert.equal(entry.checksum,expected.find(x=>x.name===entry.name)?.sha256);
 const {seed}=await import('/app/backend/dist/src/infrastructure/seed.js');await seed(target.href);
 const report={status:'PASS',database:target.pathname.slice(1),normalMigrations:applied,fictionalDemoSeed:true,homepageConfigurationRows:(await client.query('SELECT count(*)::int n FROM member_experience_configuration')).rows[0].n};
 await writeFile('/release/fixture-database.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await client.end();}
