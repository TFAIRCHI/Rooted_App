import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contentPayloadSchema} from '../../contracts/payloads.js';
import {blankContent,canonical} from '../../src/modules/revisions.js';
import {reconcileStudyBlocks} from '../../src/modules/study-blocks.js';
const id='11111111-1111-4111-8111-111111111111';
const base=contentPayloadSchema.parse({...blankContent(),body:'Original',blocks:[{id,type:'introduction',title:'Introduction',text:'Original'}]});
test('optional fields canonicalize to the exact persisted JSON without changing defined-field hashes',()=>{
 const value={body:'Study',quiz:undefined,nested:{matching:undefined,a:1},items:[undefined,2]};
 assert.equal(canonical(value),canonical(JSON.parse(JSON.stringify(value))));assert.doesNotThrow(()=>JSON.parse(canonical(value)));assert.equal(canonical({z:2,a:1}),'{"a":1,"z":2}');
});
test('modular edits project into legacy content and preserve stable IDs',()=>{
 const result=reconcileStudyBlocks({...base,blocks:[{...base.blocks![0]!,text:'Revised'}]},base);
 assert.equal(result.body,'Revised');assert.equal(result.blocks![0]!.id,id);
});
test('legacy and AI field edits update modular sections without deleting unrelated blocks',()=>{
 const original={...base,blocks:[...base.blocks!,{id:'22222222-2222-4222-8222-222222222222',type:'prayer' as const,title:'Prayer',text:'Amen'}]};
 const result=reconcileStudyBlocks({...original,body:'AI proposal'},original);
 assert.equal(result.blocks![0]!.text,'AI proposal');assert.equal(result.blocks![1]!.text,'Amen');
});
test('block schema rejects duplicate IDs, unsupported types and oversized projections',()=>{
 assert.equal(contentPayloadSchema.safeParse({...base,blocks:[...base.blocks!,...base.blocks!]}).success,false);
 assert.equal(contentPayloadSchema.safeParse({...base,blocks:[{...base.blocks![0],type:'execute'}]}).success,false);
 assert.throws(()=>reconcileStudyBlocks({...base,blocks:Array.from({length:6},(_,index)=>({...base.blocks![0]!,id:`11111111-1111-4111-8111-${String(index).padStart(12,'0')}`,text:'x'.repeat(20000)}))},base));
});
