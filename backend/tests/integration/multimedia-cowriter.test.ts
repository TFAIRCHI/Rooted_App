import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import pg from 'pg';
import { ZodError } from 'zod';
import { cowriterRoutes } from '../../src/api/cowriter-routes.js';
import { studyWorkflowRoutes } from '../../src/api/study-workflow-routes.js';
import { videoUsePolicyRoutes } from '../../src/api/video-use-policy-routes.js';
import { Database } from '../../src/infrastructure/database.js';
import { config } from '../../src/infrastructure/config.js';
import { migrate } from '../../src/infrastructure/migrate.js';
import { graceId, riversideId, seed } from '../../src/infrastructure/seed.js';
import { runStudyWorkflows } from '../../src/modules/study-workflows.js';
import { getVideoSource } from '../../src/modules/video-sources.js';
import { assertVideoUseAuthorized, videoUseAuthorized } from '../../src/modules/video-use-policy.js';
import type { WorkflowSummary } from '../../contracts/study-workflow.js';

test('multimedia workflow uses confirmed source evidence, inserts pending clips and applies a scoped edit', async t => {
  const endpoint = new URL(process.env.TEST_MIGRATION_DATABASE_URL!);
  assert.ok(['127.0.0.1','localhost'].includes(endpoint.hostname));
  const root = new pg.Client({connectionString:endpoint.href});
  await root.connect();
  const name = `gather_multimedia_${randomUUID().replaceAll('-','')}`;
  await root.query(`CREATE DATABASE ${name}`);
  endpoint.pathname = '/'+name;
  await migrate(endpoint.href);
  await seed(endpoint.href);
  const admin = new pg.Client({connectionString:endpoint.href});
  await admin.connect();
  const runtimeUrl = new URL(endpoint);
  runtimeUrl.username = 'gather_runtime';
  runtimeUrl.password = process.env.RUNTIME_DATABASE_PASSWORD!;
  const db = new Database(runtimeUrl.href);
  const app = Fastify();
  await app.register(cookie);
  const previousVideoFlag = process.env.STUDY_VIDEO_ENABLED;
  const previousManagerFlag = process.env.STUDY_COWRITER_MANAGER_ENABLED;
  process.env.STUDY_VIDEO_ENABLED = 'true';
  process.env.STUDY_COWRITER_MANAGER_ENABLED = 'false';
  t.after(async () => {
    if(previousVideoFlag === undefined)delete process.env.STUDY_VIDEO_ENABLED;
    else process.env.STUDY_VIDEO_ENABLED = previousVideoFlag;
    if(previousManagerFlag === undefined)delete process.env.STUDY_COWRITER_MANAGER_ENABLED;
    else process.env.STUDY_COWRITER_MANAGER_ENABLED = previousManagerFlag;
    await app.close();
    await db.close();
    await admin.end();
    await root.query(`DROP DATABASE ${name} WITH (FORCE)`);
    await root.end();
  });
  app.setErrorHandler((error,_request,reply)=>{
    const details=error as {statusCode?:number;message?:string};
    return reply.code(error instanceof ZodError?422:details.statusCode??500).send({message:details.message});
  });
  const token = randomUUID();
  const pastorToken = randomUUID();
  await admin.query("INSERT INTO auth_sessions(token_hash,user_id,display_name,csrf_token,expires_at) VALUES($1,'contributor','Contributor','fixture-csrf',now()+interval '1 hour')",[createHash('sha256').update(token).digest('hex')]);
  await admin.query("INSERT INTO auth_sessions(token_hash,user_id,display_name,csrf_token,expires_at) VALUES($1,'pastor','Pastor','fixture-csrf',now()+interval '1 hour')",[createHash('sha256').update(pastorToken).digest('hex')]);
  const primaryId = randomUUID();
  const supplementalId = randomUUID();
  await admin.query("INSERT INTO study_video_sources(church_id,id,actor_id,video_id,role,status) VALUES($1,$2,'contributor','abcdefghijk','primary','validating'),($1,$3,'contributor','zyxwvutsrqp','supplemental','validating')",[graceId,primaryId,supplementalId]);
  const candidateId = randomUUID();
  const flaggedCandidateId = randomUUID();
  const analysis = {
    themes:['Abiding in Christ'],summary:'The teacher emphasizes dependent prayer and fruitfulness.',
    model:'fixture',provenance:'youtube_gemini',
    candidates:[
      {id:candidateId,title:'Abide in Christ',summary:'Dependent prayer expresses abiding in Jesus.',rationale:'The section illustrates abiding.',startSeconds:60,endSeconds:130,spokenScriptureReferences:['John 15:5'],inferredScriptureReferences:[],contextFlags:['The example is an application.'],contextComplete:true,evidenceCueIds:[7]},
      {id:flaggedCandidateId,title:'A visual illustration',summary:'The illustration depends on the slide.',rationale:'The audible content is incomplete.',startSeconds:130,endSeconds:180,spokenScriptureReferences:[],inferredScriptureReferences:[],contextFlags:['Requires visual context'],contextComplete:false,evidenceCueIds:[8]},
    ],
  };
  let providerCalls=0;
  const runtime = () => ({
    provider:'azure' as const,apiKey:'fixture',model:'fixture',baseUrl:'https://fixture.openai.azure.com/openai/v1',
    fetch:(async (_url,init)=>{
      providerCalls++;
      const body=JSON.parse(String(init?.body));
      const input=JSON.parse(body.input[0].content[0].text);
      let response:unknown;
      if(body.text.format.name==='saved_study_edit'){
        assert.equal(input.title,'Abiding in Christ');
        assert.equal(input.reviewedNotes,undefined);
        assert.ok(input.references.includes('John 15:5'));
        assert.match(input.passages.find((passage:{reference:string})=>passage.reference==='John 15:5').verses[0].text,/I am the vine/);
        assert.ok(input.sections.some((section:{type:string})=>section.type==='video_segment'));
        response={summary:'Add an opening and explain the saved passage.',changes:[
          {placement:'beginning',section:null,title:'Why abiding matters',text:'Abiding gives confidence for faithful obedience.'},
          {placement:'after_scripture',section:null,title:'John 15 in context',text:'John 15:5 connects fruitfulness to dependence on Christ.'},
        ]};
      }else if(body.text.format.name==='video_study_action'){
        const block=input.blocks[0];
        response={action:'adjust',blockId:block.id,candidateId:null,sourceId:null,role:null,placement:null,startSeconds:60,endSeconds:150,text:'Extend the clip by twenty seconds.'};
      }else if(input.kind==='plan'){
        assert.equal(input.videoTeaching.length,1);
        assert.equal(input.videoTeaching[0].role,'primary');
        assert.deepEqual(input.allowedReferences,['John 15:5']);
        response={reply:'Review this two-day plan about abiding in Christ.',weekOffset:0,dayCount:2,theme:'Abiding',progression:'Prayer and faithful fruit',direction:{audience:'Adults',takeaway:'Depend on Christ',depth:'Intermediate',translation:'KJV',illustrations:'Prayer',application:'Pray before a decision'},questions:[],assumptions:[],days:[1,3].map(weekday=>({weekday,title:'Abiding in Christ',objective:'Explore dependent prayer in John 15',theme:'Faithfulness',references:['John 15:5']}))};
      }else{
        assert.equal(input.videoOptions.limit,1);
        assert.deepEqual(input.videoOptions.candidates.map((candidate:{id:string})=>candidate.id),[candidateId]);
        response={date:input.date,content:{schemaVersion:1,title:'Abiding in Christ',references:['John 15:5'],body:'Jesus calls his disciples to abide in him.',reflection:'How can prayer express dependence today?',discussionQuestion:'What does abiding change?',application:'Pray before a decision.',outboundPreview:'Reflect on John 15:5.'},evidence:['title','references','body','reflection','discussionQuestion','application','outboundPreview'].map(field=>({field,sourceId:input.sourceId,spanId:'outline'})),warnings:[],videoSelections:[{candidateId,placement:'before_reflection',introduction:'Consider how prayer can express dependence on Christ.',rationale:'Connects John 15:5 to dependent prayer ahead of reflection.'}]};
      }
      return Response.json({id:`fixture-${providerCalls}`,model:'fixture',status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify(response)}]}],usage:{input_tokens:300,output_tokens:100}});
    }) as typeof fetch,
  });
  const settings={...config(),databaseUrl:runtimeUrl.href};
  await studyWorkflowRoutes(app,db,settings,()=>new Date('2026-10-24T16:00:00Z'),runtime);
  await cowriterRoutes(app,db,settings,runtime);
  videoUsePolicyRoutes(app,db,settings);
  const prefix=`/v1/churches/${graceId}/study-workflows`;
  async function call(url:string,body?:unknown,etag?:string,expected=200,sessionToken=token){
    const response = await app.inject({method:body===undefined?'GET':'POST',url,headers:{cookie:`gather_session=${sessionToken}`,'x-csrf-token':'fixture-csrf','idempotency-key':randomUUID(),...(etag?{'if-match':etag}:{})},...(body===undefined?{}:{payload:body as Record<string,unknown>})});
    assert.equal(response.statusCode,expected,response.body);
    return response.json();
  }
  let run:WorkflowSummary = await call(prefix+'/chat',{task:'Create two studies about this primary teaching.',batch:true,videoSourceIds:[primaryId,supplementalId]});
  assert.equal(run.state,'direction_review');
  assert.match(run.messages.at(-1)!.text,/primary video needs a completed analysis/i);
  assert.equal(providerCalls,0);
  await admin.query("UPDATE study_video_sources SET status='ready',duration_seconds=240,playback_available=true,youtube_visibility='public',metadata_checked_at=now(),analysis=$3,analysis_expires_at=now()+interval '1 day' WHERE church_id=$1 AND id=$2",[graceId,primaryId,JSON.stringify(analysis)]);
  const policyPath=`/v1/churches/${graceId}/study-video-policy`;
  const {policyVersion}=await call(policyPath);
  const authorization={use:'direct_analysis',decision:'authorized',policyVersion,revision:0,commercialConfirmed:true,privacyConfirmed:true};
  await call(policyPath,{...authorization,privacyConfirmed:false},undefined,422);
  await call(policyPath,authorization,undefined,403,pastorToken);
  run = await call(prefix+`/${run.id}/discuss`,{version:run.version,task:'Continue with the primary video.'});
  assert.equal(run.state,'direction_review');
  assert.match(run.messages.at(-1)!.text,/authorize commercial and privacy use/i);
  assert.equal(providerCalls,0);
  await call(policyPath,authorization);
  await call(policyPath,authorization,undefined,409);
  const purposes=await db.transaction(graceId,'contributor',async client=>({
    analysis:await videoUseAuthorized(client,graceId,'direct_analysis'),
    publication:await videoUseAuthorized(client,graceId,'publication'),
    otherChurch:await videoUseAuthorized(client,riversideId,'direct_analysis'),
  }));
  assert.deepEqual(purposes,{analysis:true,publication:false,otherChurch:false});
  await admin.query("UPDATE study_video_sources SET status='ready',duration_seconds=240,playback_available=true,youtube_visibility='public',metadata_checked_at=now(),analysis=$3,analysis_expires_at=now()+interval '1 day' WHERE church_id=$1 AND id=$2",[graceId,supplementalId,JSON.stringify({...analysis,candidates:[]})]);
  const registered:WorkflowSummary = await call(prefix+'/chat',{task:'Edit the study to include relevant clips from https://www.youtube.com/watch?v=zyxwvutsrqp'});
  assert.equal(registered.state,'direction_review');
  assert.deepEqual(registered.videoSourceIds,[supplementalId]);
  assert.match(registered.messages.at(-1)!.text,/no playback range passed/);
  assert.equal(registered.jobs.length,0);
  assert.ok(registered.orchestration.every(step=>step.state!=='queued'));
  let unregistered:WorkflowSummary = await call(prefix+'/chat',{task:'Include clips from https://youtu.be/I7Yx0DPqT1E'});
  assert.match(unregistered.messages.at(-1)!.text,/primary teaching source or a supplemental source/);
  unregistered=await call(prefix+`/${unregistered.id}/discuss`,{version:unregistered.version,task:'Supplemental'});
  assert.equal(unregistered.state,'direction_review');
  assert.equal(unregistered.videoSourceIds?.length,1);
  assert.match(unregistered.messages.at(-1)!.text,/processing is still underway/);
  assert.equal(unregistered.jobs.length,0);
  assert.equal(providerCalls,0);
  await admin.query("UPDATE study_video_sources SET status='validating',analysis=NULL,analysis_expires_at=NULL WHERE church_id=$1 AND id=$2",[graceId,supplementalId]);
  run = await call(prefix+`/${run.id}/discuss`,{version:run.version,task:'Continue. Include at most one short clip per study.'});
  assert.equal(run.state,'plan_queued');
  await runStudyWorkflows(db,runtime);
  run = await call(prefix+`/${run.id}`);
  assert.ok(run.plan);
  run = await call(prefix+`/${run.id}/plan`,{version:run.version,plan:run.plan});
  run = await call(prefix+`/${run.id}/confirm`,{version:run.version,planHash:run.planHash,sourceHash:run.sourceHash,profileHash:run.profileHash,confirmed:true});
  for(let index=0;index<3;index++)await runStudyWorkflows(db,runtime);
  run = await call(prefix+`/${run.id}`);
  assert.equal(run.state,'drafts_saved',JSON.stringify(run));
  assert.equal(run.mapping.length,2);
  const [first,second]=run.mapping;
  const payloadOf=async(revisionId:string)=>(await admin.query('SELECT payload FROM revisions WHERE church_id=$1 AND id=$2',[graceId,revisionId])).rows[0].payload;
  const before=await payloadOf(first!.revisionId);
  const clip=before.blocks.find((block:{type:string})=>block.type==='video_segment');
  assert.equal(clip.video.candidateId,candidateId);
  assert.equal(clip.video.reviewStatus,'pending');
  assert.match(clip.video.rationale,/ahead of reflection/);
  assert.notEqual(clip.video.sourceId,primaryId);
  assert.equal(before.blocks[before.blocks.indexOf(clip)+1].type,'reflection');
  assert.ok(!(await payloadOf(second!.revisionId)).blocks?.some((block:{type:string})=>block.type==='video_segment'));
  const cowriter=`/v1/churches/${graceId}/content/${first!.contentId}/cowriter`;
  const conversation=await call(cowriter+'/conversations',{},undefined,201);
  const proposal=await call(cowriter+'/messages',{conversationId:conversation.id,kind:'chat',baseRevisionId:first!.revisionId,selectedBlockId:clip.id,task:'Include another 20 seconds for additional context.'});
  assert.equal(proposal.status,'completed',JSON.stringify(proposal));
  assert.match(proposal.result.videoProposal.description,/60–150/);
  const {version}=(await admin.query('SELECT version FROM aggregates WHERE church_id=$1 AND id=$2',[graceId,first!.contentId])).rows[0];
  const edited=await call(cowriter+`/requests/${proposal.id}/adopt`,{confirmedReplacement:true},`"${first!.contentId}:${version}"`);
  const after=await payloadOf(edited.headRevisionId);
  const editedClip=after.blocks.find((block:{id:string})=>block.id===clip.id);
  assert.equal(after.body,before.body);
  assert.equal(editedClip.video.endSeconds,150);
  assert.equal(editedClip.video.reviewStatus,'pending');
  assert.equal(editedClip.video.candidateId,undefined);
  const revisionSources=(await admin.query('SELECT source_snapshot FROM revisions WHERE church_id=$1 AND id=$2',[graceId,first!.revisionId])).rows[0].source_snapshot;
  assert.equal(revisionSources.find((source:{kind:string})=>source.kind==='youtube_analysis').analysisProvenance,'youtube_gemini');
  const requestBody={conversationId:conversation.id,kind:'chat',baseRevisionId:edited.headRevisionId,savedStudyEdit:true,task:'Expand the beginning and explain the Scripture verses already in this saved study.'};
  const expansion=await call(cowriter+'/messages',requestBody);
  assert.equal(expansion.status,'completed',JSON.stringify(expansion));
  assert.equal(expansion.result.studyEdit.changes.length,2);
  const savedExpansion=await call(cowriter+'/requests/'+expansion.id+'/adopt',{confirmedReplacement:true},edited.etag);
  const expanded=await payloadOf(savedExpansion.headRevisionId);
  assert.equal(expanded.blocks[0].title,'Why abiding matters');
  assert.equal(expanded.blocks[expanded.blocks.findIndex((block:{type:string})=>block.type==='scripture')+1].title,'John 15 in context');
  assert.deepEqual(expanded.references,after.references);
  assert.deepEqual(expanded.blocks.filter((block:{id:string})=>after.blocks.some((prior:{id:string})=>prior.id===block.id)),after.blocks);
  await call(cowriter+'/messages',requestBody,undefined,409);
  await call(policyPath,{...authorization,use:'publication'});
  await call(policyPath,{use:'direct_analysis',decision:'revoked',policyVersion,revision:1,confirmed:true});
  await db.transaction(graceId,'contributor',async (client,member)=>{
    assert.equal(await videoUseAuthorized(client,graceId,'publication'),true);
    await assert.rejects(assertVideoUseAuthorized(client,graceId,'direct_analysis'),{code:'video_use_approval_required'});
    assert.equal((await getVideoSource(client,graceId,member,primaryId)).analysis,null);
  });
});
