import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {contentPayloadSchema} from '../../contracts/payloads.js';
type Content=z.infer<typeof contentPayloadSchema>;
/** Legacy and AI field edits must update their corresponding modular sections. */
export function reconcileStudyBlocks(payload:Content,previous:Content):Content{
 if(!payload.blocks)return payload;
 if(JSON.stringify(payload.blocks)!==JSON.stringify(previous.blocks)){
  const text=(types:string[])=>payload.blocks!.filter(block=>types.includes(block.type)).map(block=>block.text).filter(Boolean).join('\n\n');
  return contentPayloadSchema.parse({...payload,
   quiz:payload.blocks.find(block=>block.quiz)?.quiz??(previous.blocks?.some(block=>block.quiz)?undefined:payload.quiz),
   matching:payload.blocks.find(block=>block.matching)?.matching??(previous.blocks?.some(block=>block.matching)?undefined:payload.matching),
   body:text(['introduction','key_truth','resource','media','activity','quiz']),reflection:text(['reflection','prayer']),discussionQuestion:text(['discussion']),application:text(['application']),references:text(['scripture']).split('\n').map(reference=>reference.trim()).filter(Boolean)});
 }
 const fields={body:['introduction','key_truth','resource','media','activity','quiz'],reflection:['reflection','prayer'],discussionQuestion:['discussion'],application:['application'],references:['scripture']} as const;
 let blocks=[...payload.blocks];
 if(JSON.stringify(payload.quiz)!==JSON.stringify(previous.quiz)){
  const first=blocks.find(block=>block.quiz);
  if(first)blocks=blocks.map(block=>block.id===first.id?{...block,quiz:payload.quiz}:block);
 }
 if(JSON.stringify(payload.matching)!==JSON.stringify(previous.matching)){
  const first=blocks.find(block=>block.matching);
  if(first)blocks=blocks.map(block=>block.id===first.id?{...block,matching:payload.matching}:block);
 }
 for(const [field,types] of Object.entries(fields)){
  const key=field as keyof typeof fields;
  if(JSON.stringify(payload[key])===JSON.stringify(previous[key]))continue;
  const value=payload[key],text=Array.isArray(value)?value.join('\n'):value;
  const matches=blocks.filter(block=>(types as readonly string[]).includes(block.type));
  if(matches.length){const first=matches[0]!;blocks=blocks.filter(block=>!matches.slice(1).some(item=>item.id===block.id)).map(block=>block.id===first.id?{...block,text}:block);}
  else if(text)blocks.push({id:randomUUID(),type:types[0],title:{body:'Introduction',reflection:'Reflection',discussionQuestion:'Discussion question',application:'Application',references:'Scripture reading'}[key],text});
 }
 return {...payload,blocks};
}
