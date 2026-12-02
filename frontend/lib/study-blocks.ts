import type { ContentDraft } from './content';
import type { ContentPayload } from './generated/contracts';
export type StudyBlock=NonNullable<ContentPayload['blocks']>[number];
export const blockTypes: {type:StudyBlock['type'];title:string}[]=[
  {type:'scripture',title:'Scripture reading'},{type:'introduction',title:'Introduction'},
  {type:'key_truth',title:'Key truth / Big idea'},{type:'discussion',title:'Discussion question'},
  {type:'reflection',title:'Reflection prompt'},{type:'application',title:'Application'},
  {type:'quiz',title:'Review quiz'},{type:'activity',title:'Activity / Game'},
  {type:'media',title:'Image / media'},{type:'video_segment',title:'Video segment'},{type:'prayer',title:'Closing prayer'},{type:'resource',title:'Additional resource'},
];
export function legacyBlocks(draft:ContentDraft):StudyBlock[]{
  return ([['scripture',draft.referencesText??''],['introduction',draft.body],['discussion',draft.discussionQuestion],['reflection',draft.reflection],['application',draft.application]] as const)
    .map(([type,text],index):StudyBlock=>({id:`00000000-0000-4000-8000-${String(index+1).padStart(12,'0')}`,type,title:blockTypes.find(item=>item.type===type)!.title,text})).concat(
      draft.quiz?[{id:'00000000-0000-4000-8000-000000000006',type:'quiz',title:'Review quiz',text:'',quiz:draft.quiz}]:[],
      draft.matching?[{id:'00000000-0000-4000-8000-000000000007',type:'activity',title:'Matching activity',text:'',matching:draft.matching}]:[],
    );
}
/** Keep existing exports, delivery previews and older readers compatible. */
export function withBlocks(draft:ContentDraft,blocks:StudyBlock[]):ContentDraft{
  const text=(types:StudyBlock['type'][])=>blocks.filter(block=>types.includes(block.type)).map(block=>block.text).filter(Boolean).join('\n\n');
  return {...draft,blocks,quiz:blocks.find(block=>block.quiz)?.quiz??(draft.blocks?.some(block=>block.quiz)?null:draft.quiz),matching:blocks.find(block=>block.matching)?.matching??(draft.blocks?.some(block=>block.matching)?null:draft.matching),body:text(['introduction','key_truth','resource','media','activity','quiz']),reflection:text(['reflection','prayer']),discussionQuestion:text(['discussion']),application:text(['application']),referencesText:text(['scripture'])};
}
