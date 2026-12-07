import assert from 'node:assert/strict';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolveKjv} from '/app/backend/dist/src/integrations/kjv.js';
import {prepareWorkflowRequest} from '/app/backend/dist/src/integrations/study-workflow.js';
const hash=x=>createHash('sha256').update(x).digest('hex');
const expected=JSON.parse(await readFile('/release/checksums.json','utf8')).migrations;
const files=(await readdir('/app/backend/dist/migrations')).filter(x=>x.endsWith('.sql')).sort();
assert.equal(files.length,50);assert.equal(expected.length,50);
const migrations=[];
for(const name of files){const sha256=hash(await readFile('/app/backend/dist/migrations/'+name));assert.equal(sha256,expected.find(x=>x.name===name)?.sha256);migrations.push({name,sha256});}
const kjvSha256=hash(await readFile('/app/backend/dist/scripture/kjv-1769-vpl.txt'));
assert.equal(kjvSha256,'7f46250da578d6256d195475c4c94b3909665fc7712efaf1989a58c38bf3c69e');
const reading=resolveKjv('John 3:16');assert.equal(reading.verses.length,1);assert.match(reading.verses[0].text,/For God so loved the world/);
const prepared=prepareWorkflowRequest({kind:'plan',task:'Create three studies from this fictional source',sourceId:'30000000-0000-4000-8000-000000000001',sourceText:'Fictional teaching fixture on John 3:16.',allowedReferences:['John 3:16'],profile:'Adult fixture',timeZone:'America/New_York',referenceSunday:'2026-11-29',plan:null,date:null,history:[]});
assert.equal(prepared.input.scriptureContext[0].reference,'John 3:16');assert.ok(prepared.input.scriptureContext[0].text.includes(reading.verses[0].text));
const report={status:'PASS',kjvSha256,migrations,resolveKjvJohn316:true,prepareWorkflowRequest:true,providerCalls:0};
await writeFile('/release/artifact-verification.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
