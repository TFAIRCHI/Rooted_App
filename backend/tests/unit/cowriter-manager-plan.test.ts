import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CowriterManagerPlanner, selectedStudyManagerFallback, simpleManagerFallback, synthesizeManagerLedger, validateManagerPlan, type ManagerScope } from '../../src/modules/cowriter-manager-plan.js';

const study='11111111-1111-4111-8111-111111111111';
const source='22222222-2222-4222-8222-222222222222';
const foreign='33333333-3333-4333-8333-333333333333';
const scope:ManagerScope={selectedStudyId:study,seriesId:null,allowedStudyIds:[study],allowedSourceIds:[source],allowedDates:['2026-11-18'],explicitPublishIntent:false};
const task=(id:string,action:string,dependsOn:string[]=[],targetId:string|null=null)=>({id,action,dependsOn,targetId,date:null});

test('failed optional work cancels only its blocked dependents and preserves independent work',()=>{
 const plan=validateManagerPlan({intent:'add_visual',desiredEndState:'Image and study checks',assumptions:[],tasks:[task('image','generate_image',[],study),task('attach','attach_image',['image'],study),task('ready','check_readiness',[],study)]},scope);
 const result=synthesizeManagerLedger(plan,{rounds:1,stalls:0,completed:[],failed:[{taskId:'image',code:'image_queue_unavailable'}]});
 assert.deepEqual(result.canceled,['attach']);assert.deepEqual(result.pending,['ready']);assert.equal(result.failed.includes('image'),true);
 const done=synthesizeManagerLedger(plan,{rounds:1,stalls:0,completed:['ready'],failed:[{taskId:'image',code:'image_queue_unavailable'}]});
 assert.equal(done.status,'partially_completed');assert.deepEqual(done.pending,[]);
});

test('manager plan selects narrow or broad specialists without granting authority',()=>{
  const simple=simpleManagerFallback('Show study readiness',scope);
  assert.deepEqual(simple?.tasks.map(item=>item.action),['check_readiness']);
  assert.equal(simpleManagerFallback('Rewrite Wednesday and publish',scope),null);
  const broad=validateManagerPlan({intent:'revise_study',desiredEndState:'Revised draft with a review activity and image candidate',assumptions:[],tasks:[
    task('source','read_source',[],source),task('study','read_study',[],study),task('scripture','verify_scripture',['source']),
    task('theology','review_theology',['source']),task('rewrite','revise_study',['study','scripture','theology'],study),
    task('activity','create_activity',['rewrite'],study),task('image','generate_image',['rewrite'],study),task('attach','attach_image',['image','rewrite'],study),
  ]},scope);
  assert.equal(broad.tasks.length,8);
  assert.deepEqual(broad.tasks.filter(item=>item.action==='publish_study'),[]);
});

test('selected-study fallback produces a scoped specialist plan for a broad write request',()=>{
  const fallback=selectedStudyManagerFallback('For November 14, create a study covering Romans 1:6. Coordinate research, Scripture, theology, curriculum, activity, visual, calendar, and review specialists. Include one image candidate.',scope);
  assert.deepEqual(fallback?.tasks.map(item=>item.action),['read_source','read_study','read_calendar','verify_scripture','review_theology','revise_study','create_activity','check_readiness','generate_image','attach_image']);
  assert.equal(fallback?.tasks.filter(item=>['read_study','review_theology','revise_study','create_activity','check_readiness','generate_image','attach_image'].includes(item.action)).every(item=>item.targetId===study),true);
  assert.equal(selectedStudyManagerFallback('Publish and delete this study',scope),null);
});

test('manager rejects invented targets, dangling dependencies and unauthorized publication',()=>{
  const base={intent:'revise_study',desiredEndState:'Update selected study',assumptions:[]};
  assert.throws(()=>validateManagerPlan({...base,tasks:[task('read','read_study',[],study)]},{...scope,selectedStudyId:foreign}));
  assert.throws(()=>validateManagerPlan({...base,tasks:[task('edit','revise_study',[],foreign)]},scope));
  assert.throws(()=>validateManagerPlan({...base,tasks:[task('edit','revise_study',['missing'],study)]},scope));
  assert.throws(()=>validateManagerPlan({...base,tasks:[task('a','read_study',['b'],study),task('b','read_study',['a'],study)]},scope));
  assert.throws(()=>validateManagerPlan({...base,tasks:[task('publish','publish_study',[],study)]},scope));
  assert.throws(()=>validateManagerPlan({intent:'publish',desiredEndState:'Publish',assumptions:[],tasks:[task('ready','check_readiness',[],study),task('publish','publish_study',['ready'],study)]},scope));
  assert.throws(()=>validateManagerPlan({...base,tasks:[task('attach','attach_image',[],study)]},scope));
  assert.throws(()=>validateManagerPlan({...base,tasks:[task('image','generate_image',[],foreign),task('attach','attach_image',['image'],study)]},{...scope,allowedStudyIds:[study,foreign]}));
  assert.throws(()=>validateManagerPlan({intent:'reschedule',desiredEndState:'Move study',assumptions:[],tasks:[task('move','move_study',[],study)]},scope));
});

test('manager rejects provider usage above its reserved input ceiling',async()=>{
  const planner=new CowriterManagerPlanner({apiKey:'fixture',model:'routine',fetch:async()=>new Response(JSON.stringify({
    id:'over-budget',status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify({intent:'answer',desiredEndState:'Show readiness',assumptions:[],tasks:[task('ready','check_readiness',[],study)]})}]}],
    usage:{input_tokens:12001,output_tokens:100},
  }),{status:200})});
  await assert.rejects(planner.plan({request:'Show readiness',history:[],scope}),/usage is missing or exceeds/);
});

test('manager synthesis separates terminal failures and cancellations from pending work',()=>{
  const plan=validateManagerPlan({intent:'add_visual',desiredEndState:'Prepare and attach one visual',assumptions:[],tasks:[
    task('study','read_study',[],study),task('image','generate_image',['study'],study),task('attach','attach_image',['image'],study),
  ]},scope);
  assert.deepEqual(synthesizeManagerLedger(plan,{rounds:1,stalls:0,completed:['study'],failed:[{taskId:'image',code:'image_task_failed'}],canceled:['attach'],artifacts:[{taskId:'study',artifactId:'revision-1'}]}),{
    status:'partially_completed',completed:['study'],failed:['image'],canceled:['attach'],pending:[],artifactCount:1,
  });
  assert.deepEqual(synthesizeManagerLedger(plan,{rounds:1,stalls:0,completed:['study']}),{
    status:'pending',completed:['study'],failed:[],canceled:[],pending:['image','attach'],artifactCount:0,
  });
});

test('manager planner bounds context and validates a structured provider response',async()=>{
  let called=0;
  const planner=new CowriterManagerPlanner({provider:'azure',baseUrl:'https://example.test/openai/v1',apiKey:'fixture',model:'routine',fetch:async()=>{
    called++;
    return new Response(JSON.stringify({id:'response-1',status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify({intent:'answer',desiredEndState:'Show readiness',assumptions:[],tasks:[task('readiness','check_readiness',[],study)]})}]}],usage:{input_tokens:100,output_tokens:30}}),{status:200,headers:{'content-type':'application/json'}});
  }});
  const result=await planner.plan({request:'Show readiness',history:[],scope});
  assert.equal(result.plan.tasks[0]?.action,'check_readiness');assert.equal(result.usage.outputTokens,30);assert.equal(called,1);
  await assert.rejects(planner.plan({request:'x'.repeat(2001),history:[],scope}),/Shorten/);assert.equal(called,1);
});

test('manager safely repairs an invalid broad selected-study proposal without expanding scope',async()=>{
  const planner=new CowriterManagerPlanner({apiKey:'fixture',model:'routine',fetch:async()=>new Response(JSON.stringify({
    id:'response-invalid',status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify({intent:'create_series',desiredEndState:'Create a new series',assumptions:[],tasks:[task('draft','draft_study',[],foreign)]})}]}],usage:{input_tokens:100,output_tokens:30},
  }),{status:200,headers:{'content-type':'application/json'}})});
  const result=await planner.plan({request:'Create a study covering Romans 1:6 with research, Scripture, theology, activity, visual, calendar, and review specialists.',history:[],scope,selectedWriteFallback:true});
  assert.equal(result.plan.intent,'revise_study');
  assert.equal(result.plan.tasks.find(item=>item.action==='revise_study')?.targetId,study);
  assert.equal(result.plan.tasks.some(item=>item.targetId===foreign),false);
});
