import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import pg from 'pg';
import Fastify from 'fastify';
import { migrate } from '../../src/infrastructure/migrate.js';
import { seed,graceId,riversideId } from '../../src/infrastructure/seed.js';
import { buildApp } from '../../src/app.js';
import { config } from '../../src/infrastructure/config.js';
import { disabledMemberV2Configuration } from '../../src/modules/member-v2-configuration.js';
import { installHomepageAuthority, publishHomepage, readHomepageDraft, reviewHomepage, saveHomepageDraft } from '../../src/modules/member-v2-homepage.js';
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
  const app=Fastify();let calls=0;const synthesized:string[]=[];
  let experienceApp: Awaited<ReturnType<typeof buildApp>> | undefined;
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
      revisionId=await insertRevision(admin as unknown as pg.PoolClient,{churchId:graceId,aggregateId:contentId,kind:'content',number:1,authorId:'contributor',payload:{schemaVersion:1,title:'Trust God',body:'Walk in faith.',reflection:'Remember His care.',discussionQuestion:'What can you trust to God?',application:'Pray today.',outboundPreview:'Read today',references:['A teaching paragraph about Psalm 23 and the shepherd.','Memory verse: John 15:11'],blocks:[
        {id:randomUUID(),type:'introduction',title:'Before the video',text:'Walk in faith.'},
        {id:randomUUID(),type:'video_segment',title:'God’s provision',text:'Consider the following excerpt.',video:{sourceId:randomUUID(),videoId:'I7Yx0DPqT1E',startSeconds:10,endSeconds:30,reviewStatus:'approved'}},
        {id:randomUUID(),type:'application',title:'After the video',text:'Remember His care.'},
      ]},calendar:{localDate:'2026-11-16',localTime:'08:00',timeZone:'America/New_York'}});
      await admin.query('UPDATE aggregates SET head_revision_id=$3 WHERE church_id=$1 AND id=$2',[graceId,contentId,revisionId]);
    }
    const revision=(await admin.query('SELECT hash FROM revisions WHERE church_id=$1 AND id=$2',[graceId,revisionId])).rows[0];
    const approvalId=randomUUID(),scheduleId=randomUUID(),publicationId=randomUUID();
    await admin.query('INSERT INTO approvals(church_id,id,aggregate_id,revision_id,hash,approver_id) VALUES($1,$2,$3,$4,$5,$6)',[graceId,approvalId,contentId,revisionId,revision.hash,'pastor']);
    await admin.query("INSERT INTO schedules(church_id,id,content_id,revision_id,approval_id,local_date,local_time,time_zone,due_at,created_by,status) VALUES($1,$2,$3,$4,$5,'2026-11-16','08:00','America/New_York',now(),'contributor','published')",[graceId,scheduleId,contentId,revisionId,approvalId]);
    await admin.query('INSERT INTO publications(church_id,id,content_id,revision_id,approval_id,schedule_id,published_at) VALUES($1,$2,$3,$4,$5,$6,now())',[graceId,publicationId,contentId,revisionId,approvalId,scheduleId]);
    await admin.query("UPDATE aggregates SET live_publication_id=$3,status='published',approval_id=$4 WHERE church_id=$1 AND id=$2",[graceId,contentId,publicationId,approvalId]);
    const runtime=new URL(url);runtime.username='gather_runtime';runtime.password=process.env.RUNTIME_DATABASE_PASSWORD!;database=new Database(runtime.href);
    const settings = { ...config(), databaseUrl: runtime.href, memberV2Enabled: true, memberV2PilotChurchIds: [graceId] };
    experienceApp = await buildApp({ database, settings });
    const experiencePath = `/v1/public/churches/grace/studies/${publicationId}/experience`;
    assert.equal((await experienceApp.inject({ url: experiencePath })).statusCode, 404);
    await database.transaction(graceId, 'admin', async (client, member) => {
      await installHomepageAuthority(client, graceId, member, settings);
      const current = await readHomepageDraft(client, graceId, member);
      const configuration = disabledMemberV2Configuration();
      configuration.modules.homepage = true;
      configuration.modules.studyReader = true;
      const brand = current.appearance.desiredBrand;
      const appearance = { ...current.appearance, desiredBrand: { ...brand, tokens: { ...brand.tokens, focusRing: '#865900' } } };
      const draft = await saveHomepageDraft(client, graceId, member, settings, { schemaVersion: 1, configuration, appearance }, current.etag);
      const exact = { schemaVersion: 1, bundleId: draft.bundleId!, bundleHash: draft.bundleHash! };
      const review = await reviewHomepage(client, graceId, member, settings, exact, draft.etag);
      await publishHomepage(client, graceId, member, settings, { ...exact, reviewId: review.reviewId! }, draft.publicationEtag);
    });
    const experience = await experienceApp.inject({ url: experiencePath });
    assert.equal(experience.statusCode, 200, experience.body);
    assert.equal(experience.headers['cache-control'], 'no-store');
    assert.deepEqual(experience.json().references.map((item: { reference: string; verses: unknown[] }) => [item.reference, item.verses.length]), [['Psalm 23', 6], ['John 15:11', 1]]);
    assert.match(experience.json().references[1].verses[0].text, /that my joy might remain in you/);
    assert.equal((await experienceApp.inject({ url: experiencePath.replace('/grace/', '/riverside/') })).statusCode, 404);
    assert.equal((await experienceApp.inject({ url: experiencePath.replace(publicationId, randomUUID()) })).statusCode, 404);
    assert.equal(experience.json().shareAllowed, true);
    const token = randomUUID();
    await admin.query("INSERT INTO auth_sessions(token_hash,user_id,display_name,csrf_token,expires_at,mfa_verified_until) VALUES($1,'admin','Fixture admin','fixture-csrf',now()+interval '1 hour',now()+interval '1 hour')", [createHash('sha256').update(token).digest('hex')]);
    const headers = { cookie: `gather_session=${token}` };
    await admin.query("UPDATE churches SET public_read_enabled=false WHERE id=$1", [graceId]);
    assert.equal((await experienceApp.inject({ url: experiencePath })).statusCode, 404);
    const restricted = await experienceApp.inject({ url: experiencePath, headers });
    assert.equal(restricted.statusCode, 200, restricted.body);
    assert.equal(restricted.json().shareAllowed, false);
    await admin.query("UPDATE churches SET public_read_enabled=true WHERE id=$1", [graceId]);
    const files=new Map<string,Buffer>();
    await studyAudioRoutes(app,database,{synthesize:async text=>{calls++;synthesized.push(text);return Buffer.alloc(1000,1);}},{put:async(key,bytes)=>{files.set(key,bytes);},get:async key=>files.get(key)!});
    app.setErrorHandler((error,_request,reply)=>reply.code((error as {statusCode?:number}).statusCode??500).send({message:error instanceof Error?error.message:'Request failed'}));
    const path=`/v1/public/churches/grace/studies/${publicationId}/audio`;
    const first=await app.inject({url:path});assert.equal(first.statusCode,200,first.body);assert.equal(first.headers['content-type'],'audio/mpeg');assert.equal(calls,1);
    const second=await app.inject({url:path,headers:{range:'bytes=10-29'}});assert.equal(second.statusCode,206);assert.equal(second.rawPayload.length,20);assert.equal(calls,1);
    assert.equal((await app.inject({url:path,headers:{range:'bytes=5000-'}})).statusCode,416);
    const ledger=(await admin.query('SELECT * FROM study_narrations')).rows[0];assert.equal(ledger.state,'ready');assert.equal(ledger.attempts,1);assert.ok(ledger.reserved_characters>0);
    assert.equal((await app.inject({url:`/v1/public/churches/riverside/studies/${publicationId}/audio`})).statusCode,404);
    if (!content) {
      assert.equal((await app.inject({url:path+'?part=1'})).statusCode,404);
      assert.equal((await app.inject({url:path+'?part=0'})).statusCode,200);
      assert.equal((await app.inject({url:path+'?part=2'})).statusCode,200);
      const before = synthesized[1];
      const after = synthesized[2];
      assert.ok(before && after);
      assert.match(before,/Before the video/);
      assert.doesNotMatch(before,/After the video/);
      assert.match(after,/After the video/);
      assert.equal((await app.inject({url:path+'?part=2'})).statusCode,200);
      assert.equal(calls,3);
    }
    assert.notEqual(graceId,riversideId);
    await admin.query('UPDATE slots SET withdrawn_at=now(),withdrawn_by=$3 WHERE church_id=$1 AND id=$2',[graceId,slotId,'contributor']);
    assert.equal((await app.inject({url:path})).statusCode,404);assert.equal((await app.inject({url:path+'?part=0'})).statusCode,404);assert.equal(calls,content?1:3);
    assert.equal((await experienceApp.inject({url:experiencePath})).statusCode,404);
  }finally{process.env=previous;await app.close();await experienceApp?.close();await database?.close();await admin.end();await root.query(`DROP DATABASE ${name} WITH (FORCE)`);await root.end();}
});
