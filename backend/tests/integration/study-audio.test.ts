import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import Fastify from 'fastify';
import { migrate } from '../../src/infrastructure/migrate.js';
import { seed,graceId,riversideId } from '../../src/infrastructure/seed.js';
import { Database } from '../../src/infrastructure/database.js';
import { studyAudioRoutes } from '../../src/api/study-audio-routes.js';
import { narrationSsml, AzureStudyNarrator } from '../../src/integrations/study-speech.js';

test('natural narration escapes study text and uses only the approved neural voice',async()=>{
  assert.match(narrationSsml('Faith <voice> & hope'),/Faith &lt;voice&gt; &amp; hope/);
  const paced=narrationSsml('Trust God. Walk in faith.\n\nRemember His care.');
  assert.match(paced,/<mstts:silence type="Sentenceboundary" value="200ms"\/>/);
  assert.match(paced,/<\/p><break time="700ms"\/><p>/);
  assert.throws(()=>narrationSsml('a'.repeat(8001)));
  const previous={...process.env};
  Object.assign(process.env,{STUDY_SPEECH_ENABLED:'true',AZURE_SPEECH_ENDPOINT:'https://speech.cognitiveservices.azure.com',AZURE_SPEECH_RESOURCE_ID:'/subscriptions/test/resource'});
  try{
    const provider=new AzureStudyNarrator(async(url,options)=>{
      assert.match(String(url),/\/tts\/cognitiveservices\/v1$/);
      assert.match(String(options?.body),/en-US-AndrewMultilingualNeural/);
      assert.match(String(options?.body),/rate="-5%"/);
      assert.equal((options?.headers as Record<string,string>)['X-Microsoft-OutputFormat'],'audio-24khz-96kbitrate-mono-mp3');
      return new Response(Buffer.alloc(1000),{headers:{'Content-Type':'audio/mpeg'}});
    },async()=>'fixture-token');
    assert.equal((await provider.synthesize('Trust God today.')).length,1000);
  }finally{process.env=previous;}
});

test('published audio is generated once, budgeted, range-readable, isolated and revoked on withdrawal',async()=>{
  const url=new URL(process.env.TEST_MIGRATION_DATABASE_URL!);assert.ok(['localhost','127.0.0.1'].includes(url.hostname));
  const root=new pg.Client({connectionString:url.href});await root.connect();
  const name=`audio_${randomUUID().replaceAll('-','')}`;await root.query(`CREATE DATABASE ${name}`);url.pathname='/'+name;
  const admin=new pg.Client({connectionString:url.href});let database:Database|undefined;
  const app=Fastify();let calls=0;
  const previous={...process.env};Object.assign(process.env,{STUDY_SPEECH_ENABLED:'true',AZURE_SPEECH_ENDPOINT:'https://speech.cognitiveservices.azure.com',AZURE_SPEECH_RESOURCE_ID:'/subscriptions/test/resource'});
  try{
    await migrate(url.href);await seed(url.href);await admin.connect();
    await admin.query("UPDATE churches SET public_read_enabled=true,reading_policy='public' WHERE id=ANY($1::uuid[])",[[graceId,riversideId]]);
    const content=(await admin.query("SELECT a.id,a.slot_id,a.head_revision_id,r.hash FROM aggregates a JOIN revisions r ON r.church_id=a.church_id AND r.id=a.head_revision_id WHERE a.church_id=$1 AND a.kind='content' LIMIT 1",[graceId])).rows[0];
    // The seed may contain only plan fixtures; construct a minimal published snapshot.
    let contentId=content?.id,revisionId=content?.head_revision_id,slotId=content?.slot_id;
    if(!content){
      const plan=(await admin.query("SELECT * FROM aggregates WHERE church_id=$1 AND kind='plan' LIMIT 1",[graceId])).rows[0];
      contentId=randomUUID();revisionId=randomUUID();slotId=plan.slot_id;
      await admin.query("INSERT INTO aggregates(church_id,id,kind,slot_id,plan_id,status) VALUES($1,$2,'content',$3,$4,'draft')",[graceId,contentId,slotId,plan.id]);
      const { insertRevision }=await import('../../src/modules/revisions.js');
      revisionId=await insertRevision(admin as unknown as pg.PoolClient,{churchId:graceId,aggregateId:contentId,kind:'content',number:1,authorId:'contributor',payload:{schemaVersion:1,title:'Trust God',body:'Walk in faith.',reflection:'Remember His care.',discussionQuestion:'What can you trust to God?',application:'Pray today.',outboundPreview:'Read today',references:['John 6:68']},calendar:{localDate:'2026-11-16',localTime:'08:00',timeZone:'America/New_York'}});
      await admin.query('UPDATE aggregates SET head_revision_id=$3 WHERE church_id=$1 AND id=$2',[graceId,contentId,revisionId]);
    }
    const revision=(await admin.query('SELECT hash FROM revisions WHERE church_id=$1 AND id=$2',[graceId,revisionId])).rows[0];
    const approvalId=randomUUID(),scheduleId=randomUUID(),publicationId=randomUUID();
    await admin.query('INSERT INTO approvals(church_id,id,aggregate_id,revision_id,hash,approver_id) VALUES($1,$2,$3,$4,$5,$6)',[graceId,approvalId,contentId,revisionId,revision.hash,'pastor']);
    await admin.query("INSERT INTO schedules(church_id,id,content_id,revision_id,approval_id,local_date,local_time,time_zone,due_at,created_by,status) VALUES($1,$2,$3,$4,$5,'2026-11-16','08:00','America/New_York',now(),'contributor','published')",[graceId,scheduleId,contentId,revisionId,approvalId]);
    await admin.query('INSERT INTO publications(church_id,id,content_id,revision_id,approval_id,schedule_id,published_at) VALUES($1,$2,$3,$4,$5,$6,now())',[graceId,publicationId,contentId,revisionId,approvalId,scheduleId]);
    await admin.query("UPDATE aggregates SET live_publication_id=$3,status='published',approval_id=$4 WHERE church_id=$1 AND id=$2",[graceId,contentId,publicationId,approvalId]);
    const runtime=new URL(url);runtime.username='gather_runtime';runtime.password=process.env.RUNTIME_DATABASE_PASSWORD!;database=new Database(runtime.href);
    const files=new Map<string,Buffer>();
    await studyAudioRoutes(app,database,{synthesize:async()=>{calls++;return Buffer.alloc(1000,1);}},{put:async(key,bytes)=>{files.set(key,bytes);},get:async key=>files.get(key)!});
    app.setErrorHandler((error,_request,reply)=>reply.code((error as {statusCode?:number}).statusCode??500).send({message:error instanceof Error?error.message:'Request failed'}));
    const path=`/v1/public/churches/grace/studies/${publicationId}/audio`;
    const first=await app.inject({url:path});assert.equal(first.statusCode,200,first.body);assert.equal(first.headers['content-type'],'audio/mpeg');assert.equal(calls,1);
    const second=await app.inject({url:path,headers:{range:'bytes=10-29'}});assert.equal(second.statusCode,206);assert.equal(second.rawPayload.length,20);assert.equal(calls,1);
    assert.equal((await app.inject({url:path,headers:{range:'bytes=5000-'}})).statusCode,416);
    const ledger=(await admin.query('SELECT * FROM study_narrations')).rows[0];assert.equal(ledger.state,'ready');assert.equal(ledger.attempts,1);assert.ok(ledger.reserved_characters>0);
    assert.equal((await app.inject({url:`/v1/public/churches/riverside/studies/${publicationId}/audio`})).statusCode,404);
    assert.notEqual(graceId,riversideId);
    await admin.query('UPDATE slots SET withdrawn_at=now(),withdrawn_by=$3 WHERE church_id=$1 AND id=$2',[graceId,slotId,'contributor']);
    assert.equal((await app.inject({url:path})).statusCode,404);assert.equal(calls,1);
  }finally{process.env=previous;await app.close();await database?.close();await admin.end();await root.query(`DROP DATABASE ${name} WITH (FORCE)`);await root.end();}
});
