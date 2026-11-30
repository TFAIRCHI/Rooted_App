import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { prepareWorkflowRequest, azureWorkflowSchema, sourceReferences, validateCompleteDay, validateWorkflowPlan, weekSunday, WorkflowModel } from '../../src/integrations/study-workflow.js';
import type { WorkflowPlan } from '../../contracts/study-workflow.js';
import { completeDayWithoutQuizSchema, completeDayWithQuizSchema, completeDayWithMatchingSchema } from '../../contracts/study-workflow.js';
import { contentPayloadSchema } from '../../contracts/payloads.js';
import { workflowFixtureFetch } from '../../src/testing/workflow-model.js';

export const fixtureDirection={audience:'Adults of varied familiarity',takeaway:'Bring honest questions to Jesus',depth:'Simple through intermediate',translation:'Use supplied references; no quotations',illustrations:'A daily decision',application:'Name one question and one faithful next step'};
export function fixtureDay(date:string,sourceId:string){return {date,content:{schemaVersion:1,title:'Trust with questions',references:['John 6:68'],body:'Synthetic devotional explanation grounded in the outline.',reflection:'Where do you feel uncertain?',discussionQuestion:'How can trust and questions coexist?',application:'Name one question and speak with a trusted friend.',outboundPreview:'Explore trust with honest questions.'},evidence:['title','references','body','reflection','discussionQuestion','application','outboundPreview'].map(field=>({field,sourceId,spanId:'outline'})),warnings:['References require human verification.']};}
export const fixturePlan:WorkflowPlan={theme:'Trust amid uncertainty',progression:'Observe, reflect, act',weekStart:'2026-11-01',direction:fixtureDirection,questions:[],assumptions:['Three proposed dates for your confirmation'],days:[2,4,6].map(day=>({date:`2026-11-0${day}`,title:'Trust with questions',objective:'Explore honest faith',theme:'Trust',references:['John 6:68']}))};
test('every draft output variant satisfies Azure strict required-field rules and excludes image attachment authority',()=>{
  for(const variant of [{},{quizRequested:true},{matchingRequested:true}]){
    const prepared=prepareWorkflowRequest({kind:'day',task:'Write a study',sourceId:randomUUID(),sourceText:'John 6:68. Trust Jesus.',allowedReferences:['John 6:68'],profile:'Adults',timeZone:'America/New_York',referenceSunday:'2026-11-15',plan:null,date:'2026-11-16',history:[],...variant});
    function check(node:unknown){
      if(!node||typeof node!=='object')return;
      const schema=node as Record<string,unknown>;
      assert.equal(schema.oneOf,undefined,'Azure rejects oneOf even inside an optional distribution field');
      if(schema.type==='object')assert.deepEqual([...(schema.required as string[])].sort(),Object.keys(schema.properties as object).sort());
      for(const value of Object.values(schema))if(Array.isArray(value))value.forEach(check);else check(value);
    }
    check(prepared.schema);
    const content=(prepared.schema.properties as Record<string,{properties:Record<string,unknown>}>).content!;
    assert.equal(content.properties.image,undefined);
  }
  const sourceId=randomUUID(),day=fixtureDay('2026-11-16',sourceId);
  const quiz={type:'multiple_choice' as const,prompt:'What did Peter say Jesus has?',choices:['The words of eternal life','A place to hide','A new boat'],correctIndex:0,explanation:'Peter points to Jesus as the source of eternal life.',reference:'John 6:68'};
  const matching={type:'matching' as const,prompt:'Match each statement to the passage detail.',pairs:[{left:'Peter',right:'Follower'},{left:'Jesus',right:'Teacher'},{left:'Words',right:'Eternal life'}],explanation:'Each pair is tied to the reviewed passage.',reference:'John 6:68'};
  const blocks=[{id:randomUUID(),type:'quiz' as const,title:'Review',text:'Review the passage.',quiz,matching}];
  const metadata={audience:'Adults',distribution:{mode:'groups' as const,groupIds:[randomUUID()]},blocks};
  for(const [schema,activity] of [[completeDayWithoutQuizSchema,{}],[completeDayWithQuizSchema,{quiz}],[completeDayWithMatchingSchema,{matching}]] as const){
    const absent=schema.parse({...day,content:{...day.content,...activity,audience:null,distribution:null,blocks:null}});
    assert.deepEqual(validateCompleteDay(absent,day.date,sourceId,['John 6:68']).content,{...day.content,...activity});
    for(const distribution of [metadata.distribution,{mode:'congregation' as const,groupIds:[]}]){
      const content={...day.content,...activity,...metadata,distribution};
      const parsed=validateCompleteDay(schema.parse({...day,content}),day.date,sourceId,['John 6:68']).content;
      assert.deepEqual(parsed,content);
      assert.deepEqual(contentPayloadSchema.parse(parsed),content);
    }
    const nullableBlock={...blocks[0],quiz:null,matching:null};
    const withBlock=schema.parse({...day,content:{...day.content,...activity,audience:null,distribution:null,blocks:[nullableBlock]}});
    assert.ok(blocks[0]);
    const {quiz:_quiz,matching:_matching,...plainBlock}=blocks[0];
    assert.deepEqual(validateCompleteDay(withBlock,day.date,sourceId,['John 6:68']).content.blocks,[plainBlock]);
  }
  assert.deepEqual(validateCompleteDay(day,day.date,sourceId,['John 6:68']).content,day.content);
  for(const invalid of [{...day.content,unexpected:null},{...day.content,title:null},{...day.content,distribution:{mode:'groups',groupIds:[],unexpected:null}},{...day.content,blocks:[{...blocks[0],unexpected:null}]}])assert.throws(()=>validateCompleteDay({...day,content:invalid},day.date,sourceId,['John 6:68']));
});

test('Azure union adaptation requires disjoint required literal tags and preserves the original schema',()=>{
  const branch=(mode:string)=>({type:'object',properties:{mode:{const:mode}},required:['mode'],additionalProperties:false});
  const legacy={type:'object',properties:{distribution:{anyOf:[{oneOf:[branch('church'),branch('groups')]},{type:'null'}]}},required:['distribution'],additionalProperties:false};
  const before=JSON.stringify(legacy),normalized=azureWorkflowSchema(legacy);
  assert.equal(JSON.stringify(legacy),before);
  const wire=normalized as typeof legacy;
  assert.equal(JSON.stringify(wire).includes('"oneOf"'),false);
  assert.match(JSON.stringify(wire),/"enum":\["church"\]/);
  assert.deepEqual(azureWorkflowSchema(normalized),normalized);
  assert.throws(()=>azureWorkflowSchema({oneOf:[branch('same'),branch('same')]}),/response format/);
  const untyped=(mode:string)=>{const {type:_,...value}=branch(mode);return value;};
  assert.throws(()=>azureWorkflowSchema({oneOf:[untyped('church'),untyped('groups')]}),/response format/);
  assert.throws(()=>azureWorkflowSchema({oneOf:[{type:'integer'},{type:'number'}]}),/response format/);
  assert.throws(()=>azureWorkflowSchema({oneOf:[branch('a'),branch('b')],anyOf:[{type:'object'}]}),/response format/);
  assert.throws(()=>azureWorkflowSchema({const:'a',enum:['b']}),/response format/);
});

test('saved pre-fix requests are adapted at submission without changing the confirmed input',async()=>{
  const sourceId=randomUUID(),date='2026-11-30';
  const prepared=prepareWorkflowRequest({kind:'day',task:'Write a synthetic study',sourceId,sourceText:'John 6:68. Synthetic outline.',allowedReferences:['John 6:68'],profile:'Adults',timeZone:'America/New_York',referenceSunday:'2026-11-29',plan:null,date,history:[]});
  const distribution=((prepared.schema.properties as Record<string,unknown>).content as {properties:{distribution:{anyOf:Record<string,unknown>[]}}}).properties.distribution.anyOf[0]!;
  assert.ok(distribution.anyOf);distribution.oneOf=distribution.anyOf;delete distribution.anyOf;
  const before=JSON.stringify(prepared);let calls=0;
  const model=new WorkflowModel({provider:'azure',baseUrl:'https://fixture.openai.azure.com/openai/v1',apiKey:'fixture-not-a-credential',model:'fixture',fetch:async(_url,init)=>{
    calls++;const body=JSON.parse(init!.body as string);
    assert.equal(JSON.stringify(body.text.format.schema).includes('"oneOf"'),false);
    assert.equal(body.text.format.strict,true);assert.equal(body.store,false);assert.deepEqual(body.tools,[]);
    assert.deepEqual(JSON.parse(body.input[0].content[0].text),prepared.input);
    return Response.json({id:'synthetic-wire-response',model:'fixture',status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify(fixtureDay(date,sourceId))}]}],usage:{input_tokens:20,output_tokens:50}});
  }});
  const result=await model.generate(prepared);assert.ok(result.value&&'date' in result.value);
  assert.equal(result.value.date,date);
  assert.equal(calls,1);assert.equal(JSON.stringify(prepared),before);
});

test('isolated model fixture reproduces Azure rejection of unsupported nested oneOf',async()=>{
  const prepared=prepareWorkflowRequest({kind:'day',task:'Synthetic fixture',sourceId:randomUUID(),sourceText:'John 6:68. Synthetic notes.',allowedReferences:['John 6:68'],profile:'Adults',timeZone:'America/New_York',referenceSunday:'2026-11-29',plan:null,date:'2026-11-30',history:[]});
  const send=(schema:Record<string,unknown>)=>workflowFixtureFetch('https://fixture.openai.azure.com/openai/v1/responses',{body:JSON.stringify({model:'fixture',text:{format:{schema}},input:[{content:[{text:JSON.stringify(prepared.input)}]}]})});
  assert.equal((await send(prepared.schema)).status,200);
  const invalid=structuredClone(prepared.schema);
  const distribution=((invalid.properties as Record<string,unknown>).content as {properties:{distribution:{anyOf:Record<string,unknown>[]}}}).properties.distribution.anyOf[0]!;
  distribution.oneOf=distribution.anyOf;delete distribution.anyOf;
  const response=await send(invalid);assert.equal(response.status,400);assert.equal((await response.json()).error.code,'invalid_json_schema');
});
test('workflow dates use the church timezone, Sunday boundaries and cross-month weeks',()=>{
  assert.equal(weekSunday(new Date('2026-11-01T03:30:00Z'),'America/New_York'),'2026-10-25');
  assert.equal(weekSunday(new Date('2026-11-01T07:30:00Z'),'America/New_York'),'2026-11-01');
  assert.equal(weekSunday(new Date('2027-01-01T10:00:00Z'),'America/New_York'),'2026-12-27');
  assert.deepEqual(sourceReferences('John 6:68; John 6:68. Also Psalm 46:1–3.'),['John 6:68','Psalm 46:1-3']);
  assert.equal(validateWorkflowPlan(fixturePlan,['John 6:68'],'America/New_York').days.length,3);
  assert.throws(()=>validateWorkflowPlan({...fixturePlan,days:[fixturePlan.days[0],fixturePlan.days[0]]},['John 6:68'],'America/New_York'));
  assert.throws(()=>validateWorkflowPlan({...fixturePlan,weekStart:'2026-11-02'},['John 6:68'],'America/New_York'));
  const threeWeeks={...fixturePlan,days:[1,3,5,8,10,12,15,17,19].map(offset=>({date:new Date(Date.parse('2026-11-01T00:00:00Z')+offset*86400000).toISOString().slice(0,10),title:`Study ${offset}`,objective:'Explore honest faith',theme:'Trust',references:['John 6:68']}))};
  assert.equal(validateWorkflowPlan(threeWeeks,['John 6:68'],'America/New_York').days.length,9);
  assert.throws(()=>validateWorkflowPlan({...threeWeeks,days:[...threeWeeks.days,{...threeWeeks.days[0],date:'2026-11-22'}]},['John 6:68'],'America/New_York'));
});
test('complete day schema requires all editor fields and exact source evidence',()=>{
  const id=randomUUID(),day=fixtureDay('2026-11-02',id);
  assert.equal(validateCompleteDay(day,day.date,id,['John 6:68']).content.references[0],'John 6:68');
  assert.throws(()=>validateCompleteDay({...day,content:{...day.content,body:''}},day.date,id,['John 6:68']));
  assert.throws(()=>validateCompleteDay({...day,evidence:day.evidence.slice(1)},day.date,id,['John 6:68']));
  assert.throws(()=>validateCompleteDay(day,day.date,randomUUID(),['John 6:68']));
  assert.throws(()=>validateCompleteDay({...day,content:{...day.content,references:['John 1:1']}},day.date,id,['John 6:68']));
  const quiz={type:'multiple_choice',prompt:'What did Peter say Jesus has?',choices:['The words of eternal life','A place to hide','A new boat'],correctIndex:0,explanation:'Peter points to Jesus as the source of eternal life.',reference:'John 6:68'};
  assert.throws(()=>validateCompleteDay(day,day.date,id,['John 6:68'],true));
  assert.equal(validateCompleteDay({...day,content:{...day.content,quiz}},day.date,id,['John 6:68'],true).content.quiz?.correctIndex,0);
  assert.throws(()=>validateCompleteDay({...day,content:{...day.content,quiz:{...quiz,correctIndex:3}}},day.date,id,['John 6:68'],true));
  assert.throws(()=>validateCompleteDay({...day,content:{...day.content,quiz:{...quiz,reference:'John 1:1'}}},day.date,id,['John 6:68'],true));
  const matching={type:'matching',prompt:'Match each statement to the passage detail.',pairs:[{left:'Peter',right:'Follower'},{left:'Jesus',right:'Teacher'},{left:'Words',right:'Eternal life'}],explanation:'Each pair is tied to the reviewed passage.',reference:'John 6:68'};
  assert.throws(()=>validateCompleteDay(day,day.date,id,['John 6:68'],false,true));
  assert.equal(validateCompleteDay({...day,content:{...day.content,matching}},day.date,id,['John 6:68'],false,true).content.matching?.pairs.length,3);
  assert.throws(()=>validateCompleteDay({...day,content:{...day.content,matching:{...matching,pairs:[matching.pairs[0],matching.pairs[0],matching.pairs[2]]}}},day.date,id,['John 6:68'],false,true));
  assert.throws(()=>validateCompleteDay({...day,content:{...day.content,matching:{...matching,reference:'John 1:1'}}},day.date,id,['John 6:68'],false,true));
  const matchingRequest=prepareWorkflowRequest({kind:'day',task:'Create matching',sourceId:id,sourceText:'John 6:68.',allowedReferences:['John 6:68'],profile:'Demo',timeZone:'America/New_York',referenceSunday:'2026-10-25',plan:fixturePlan,date:day.date,history:[],matchingRequested:true});
  assert.ok(JSON.stringify(matchingRequest.schema).includes('matching'));
  const oversized={kind:'day' as const,task:'Draft',sourceId:id,sourceText:'x'.repeat(50000),allowedReferences:['John 6:68'],profile:'Demo',timeZone:'America/New_York',referenceSunday:'2026-10-25',plan:fixturePlan,date:day.date,history:[]};
  assert.ok(prepareWorkflowRequest(oversized).input.sourceText.length<5000);
  assert.throws(()=>prepareWorkflowRequest({...oversized,history:[{role:'user',text:'x'.repeat(30000)}]}));
});
test('full-day Azure response preserves complete payload, source IDs and actual usage',async()=>{
  const id=randomUUID(),date='2026-11-02';
  const prepared=prepareWorkflowRequest({kind:'day',task:'Draft',sourceId:id,sourceText:'John 6:68. Trust with questions.',allowedReferences:['John 6:68'],profile:'Demo',timeZone:'America/New_York',referenceSunday:'2026-10-25',plan:fixturePlan,date,history:[]});
  const fetcher:typeof fetch=async(_url,init)=>{const body=JSON.parse(init!.body as string);assert.equal(body.model,'gpt-5.6-luna');assert.equal(body.store,false);assert.deepEqual(body.tools,[]);assert.equal(body.text.format.strict,true);assert.equal(new Headers(init!.headers).get('api-key'),'fixture');return Response.json({id:'fixture-response',model:body.model,status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify(fixtureDay(date,id))}]}],usage:{input_tokens:400,output_tokens:300}});};
  const result=await new WorkflowModel({apiKey:'fixture',model:'gpt-5.6-luna',baseUrl:'https://fixture.openai.azure.com/openai/v1',fetch:fetcher}).generate(prepared);
  assert.equal(result.usage.inputTokens,400);assert.ok(result.value&&'content'in result.value);
});
