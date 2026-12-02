"use client";
import { useState,useEffect,type ReactNode } from 'react';
import type { ContentDraft } from '../lib/content';
import { blockTypes,legacyBlocks,withBlocks,type StudyBlock } from '../lib/study-blocks';
import { formatVideoTime, useVideoSources } from '../lib/video-sources';
import { VideoSourcePanel } from './video-source-panel';
import { candidateBlock, isVideoBlock, VideoSegmentEditor, type VideoBlock, type VideoReviewDecision } from './video-segment-editor';

export function ModularStudyBuilder({draft,disabled,onChange,studyId,context,churchId,csrf,videoActive=true,canAnalyzeVideo=true,videoPolicyHref,onPendingVideoEdit}:{context?:ReactNode;studyId?:string;draft:ContentDraft;disabled:boolean;onChange:(draft:ContentDraft,reviewedVideo?:VideoBlock)=>void;churchId?:string;csrf?:string;videoActive?:boolean;canAnalyzeVideo?:boolean;videoPolicyHref?:string;onPendingVideoEdit?:(id:string,pending:boolean)=>void}){
  const blocks=draft.blocks??legacyBlocks(draft);
  const videoSources = useVideoSources(churchId, studyId, videoActive);
  const [addingVideo, setAddingVideo] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const videoSourceIds = new Set(blocks.filter(isVideoBlock).map(block => block.video.sourceId));
  const [libraryOpen,setLibraryOpen]=useState(true);
  useEffect(()=>{const media=window.matchMedia?.('(max-width:1150px)');if(!media)return;const change=()=>setLibraryOpen(!media.matches);change();media.addEventListener('change',change);return()=>media.removeEventListener('change',change);},[]);
  const [selected,setSelected]=useState<string|null>(null),[drag,setDrag]=useState<string|null>(null),[search,setSearch]=useState(''),[notice,setNotice]=useState('');
  function update(next:StudyBlock[], reviewedVideo?:VideoBlock){
    onChange(withBlocks(draft,next), reviewedVideo);
    setNotice('Study updated. Changes will autosave.');
  }
  function insertVideo(next: VideoBlock) {
    if (disabled || blocks.length >= 100) return;
    const reflectionIndex = blocks.findIndex(block => block.type === 'reflection' || block.type === 'discussion' || block.type === 'application');
    const insertionIndex = reflectionIndex < 0 ? blocks.length : reflectionIndex;
    update([...blocks.slice(0, insertionIndex), next, ...blocks.slice(insertionIndex)]);
    setSelected(next.id);
    setAddingVideo(false);
  }
  function saveVideo(next: VideoBlock, decision?: VideoReviewDecision) {
    if (disabled) return;
    update(blocks.map(block => block.id === next.id ? next : block), decision ? next : undefined);
  }
  useEffect(()=>{function apply(event:Event){const operation=(event as CustomEvent<{studyId:string;id:string;action:string;applied?:boolean;reason?:string}>).detail;if(disabled||operation.studyId!==studyId)return;const index=blocks.findIndex(block=>block.id===operation.id);if(index<0){setNotice('The selected section is no longer available.');return;}if(operation.action==='duplicate'){if(blocks.length>=100){operation.reason='This study already has the maximum number of sections.';return;}operation.applied=true;update([...blocks.slice(0,index+1),duplicateBlock(blocks[index]),...blocks.slice(index+1)]);}else{const destination=operation.action==='first'?0:operation.action==='last'?blocks.length-1:index+(operation.action==='up'?-1:1);if(destination<0||destination>=blocks.length||destination===index){operation.reason='This section is already at that end of the study. Its position has not changed.';return;}move(operation.id,destination);operation.applied=true;}}window.addEventListener('rooted:block-operation',apply);return()=>window.removeEventListener('rooted:block-operation',apply);});
  function duplicateBlock(block: StudyBlock): StudyBlock {
    const copy = { ...block, id: crypto.randomUUID() };
    return isVideoBlock(copy) ? { ...copy, video: { ...copy.video, reviewStatus: 'pending' } } : copy;
  }
  function add(type:StudyBlock['type']){
    if (type === 'video_segment') {
      setAddingVideo(true);
      setSelected(null);
      if (!videoSources.items.some(source => source.playbackAvailable)) setSourcesOpen(true);
      return;
    }
    const reference=draft.referencesText?.split('\n').map(item=>item.trim()).find(Boolean)??'';if(type==='quiz'&&!reference){setNotice('Add a Scripture reference before adding a review quiz.');return;}const id=crypto.randomUUID();const block:StudyBlock={id,type,title:blockTypes.find(item=>item.type===type)!.title,text:'',...(type==='quiz'?{quiz:{type:'multiple_choice',prompt:'What does this passage teach?',choices:['First answer','Second answer','Third answer'],correctIndex:0,explanation:'Explain why this answer follows from the passage.',reference}}:{})};update([...blocks,block]);setSelected(id);}
  function move(id:string,to:number){const next=[...blocks],from=next.findIndex(block=>block.id===id);if(from<0||to<0||to>=next.length)return;const [block]=next.splice(from,1);next.splice(to,0,block);update(next);setNotice(`${block.title} moved to position ${to+1}.`);}
  return <section className="modular-studio" aria-label="Modular Study Studio">
    <details className="block-library" open={libraryOpen} onToggle={event=>setLibraryOpen(event.currentTarget.open)}><summary>＋ Blocks & templates</summary><h3>Add to your study</h3><label>Search blocks<input value={search} onChange={event=>setSearch(event.target.value)} /></label><p className="eyebrow">Content blocks</p>{blockTypes.filter(item=>(item.type!=='video_segment'||videoSources.enabled)&&item.title.toLowerCase().includes(search.toLowerCase())).map(item=><button key={item.type} type="button" disabled={disabled||blocks.length>=100} onClick={()=>add(item.type)}>{item.title}<span aria-hidden="true">＋</span></button>)}<details><summary>Study templates</summary>{['Daily devotional','Small group discussion','Youth reflection'].map(template=><button key={template} type="button" disabled={disabled} onClick={()=>{const types:StudyBlock['type'][]=template==='Small group discussion'?['key_truth','discussion','discussion','application','prayer']:['introduction','reflection','application','prayer'];update([...blocks,...types.map(type=>({id:crypto.randomUUID(),type,title:blockTypes.find(item=>item.type===type)!.title,text:''}))]);}}>{template} · add sections</button>)}</details></details>
    <div className="block-builder">{context}{churchId&&csrf&&<VideoSourcePanel controller={videoSources} csrf={csrf} studyId={studyId} disabled={disabled} referencedIds={videoSourceIds} canAnalyze={canAnalyzeVideo} policySettingsHref={videoPolicyHref} open={sourcesOpen} onToggle={setSourcesOpen} onInsert={(source,candidate)=>{const next=candidateBlock(source,candidate);if(next)insertVideo(next);}}/>}<details className="study-details"><summary>Study title & audience</summary><label>Study title<input value={draft.title} disabled={disabled} maxLength={500} onChange={event=>onChange({...draft,title:event.target.value})} /></label><label>Intended audience<input value={draft.audience??'Full Congregation'} disabled={disabled} maxLength={200} onChange={event=>onChange({...draft,audience:event.target.value})} /></label><p className="fine">Audience guides writing. Distribution is selected separately when scheduling.</p></details><p role="status" className="fine">{notice}</p>
      {addingVideo&&<section className="study-block selected" aria-label="Add a video segment">
        <VideoSegmentEditor sources={videoSources.items} disabled={disabled} active={videoActive} onSave={insertVideo} onPendingChange={pending=>onPendingVideoEdit?.("new",pending)} onClose={()=>setAddingVideo(false)} />
      </section>}
      {blocks.map((block,index)=><section key={block.id} className={`study-block ${selected===block.id?'selected':''}`} onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();if(drag&&!disabled)move(drag,index);setDrag(null);}}>
        <div className="block-heading"><button type="button" draggable={!disabled} disabled={disabled} aria-label={`Drag ${block.title}`} onDragStart={()=>setDrag(block.id)} onDragEnd={()=>setDrag(null)}>⠿</button><button type="button" aria-expanded={selected===block.id} onClick={()=>setSelected(selected===block.id?null:block.id)}><span>{block.title}</span><small>{isVideoBlock(block)?`${formatVideoTime(block.video.startSeconds)}–${formatVideoTime(block.video.endSeconds)} · ${block.video.reviewStatus==='approved'?'Approved':block.video.reviewStatus==='rejected'?'Rejected':'Pending review'}`:block.text.slice(0,90)||'Add content to this section'}</small></button></div>
        {(selected===block.id||isVideoBlock(block))&&<div className="block-content" hidden={selected!==block.id}>{isVideoBlock(block)?<VideoSegmentEditor
          key={JSON.stringify([block.title, block.text, block.video])}
          block={block} sources={videoSources.items} disabled={disabled} active={videoActive && selected===block.id} onSave={saveVideo} onPendingChange={pending=>onPendingVideoEdit?.(block.id,pending)}
        />:<><label>Section title<input value={block.title} disabled={disabled} maxLength={200} onChange={event=>update(blocks.map(item=>item.id===block.id?{...item,title:event.target.value}:item))}/></label><label>{block.type==='scripture'?'Scripture references · one per line':'Section content · Markdown supported'}<textarea rows={5} disabled={disabled} maxLength={20000} value={block.text} onChange={event=>update(blocks.map(item=>item.id===block.id?{...item,text:event.target.value}:item))}/></label>{block.quiz&&<fieldset disabled={disabled}><legend>Interactive review quiz</legend><label>Quiz question<input value={block.quiz.prompt} maxLength={500} onChange={event=>update(blocks.map(item=>item.id===block.id?{...item,quiz:{...block.quiz!,prompt:event.target.value}}:item))}/></label>{block.quiz.choices.map((choice,choiceIndex)=><label key={choiceIndex}>Answer {choiceIndex+1}<input value={choice} maxLength={200} onChange={event=>update(blocks.map(item=>item.id===block.id?{...item,quiz:{...block.quiz!,choices:block.quiz!.choices.map((answer,index)=>index===choiceIndex?event.target.value:answer)}}:item))}/></label>)}<label>Correct answer<select value={block.quiz.correctIndex} onChange={event=>update(blocks.map(item=>item.id===block.id?{...item,quiz:{...block.quiz!,correctIndex:Number(event.target.value)}}:item))}>{block.quiz.choices.map((choice,index)=><option key={index} value={index}>{choice}</option>)}</select></label><label>Answer explanation<textarea value={block.quiz.explanation} maxLength={1000} onChange={event=>update(blocks.map(item=>item.id===block.id?{...item,quiz:{...block.quiz!,explanation:event.target.value}}:item))}/></label><label>Quiz Scripture reference<input value={block.quiz.reference} maxLength={100} onChange={event=>update(blocks.map(item=>item.id===block.id?{...item,quiz:{...block.quiz!,reference:event.target.value}}:item))}/></label></fieldset>}</>}<div className="actions"><button type="button" disabled={disabled||index===0} onClick={()=>move(block.id,index-1)}>Move up</button><button type="button" disabled={disabled||index===blocks.length-1} onClick={()=>move(block.id,index+1)}>Move down</button><button type="button" disabled={disabled||blocks.length>=100} onClick={()=>{const copy=duplicateBlock(block);update([...blocks.slice(0,index+1),copy,...blocks.slice(index+1)]);setSelected(copy.id);}}>Duplicate</button><button type="button" disabled={disabled} onClick={()=>update(blocks.filter(item=>item.id!==block.id))}>Remove</button><button type="button" disabled={disabled} onClick={()=>window.dispatchEvent(new CustomEvent('rooted:block-context',{detail:{studyId,id:block.id,type:block.type,title:block.title,text:block.text,audience:draft.audience??'Full Congregation'}}))}>Ask AI</button></div></div>}
      </section>)}<button type="button" disabled={disabled||blocks.length>=100} onClick={()=>add('introduction')}>＋ Add a block</button>
    </div>
  </section>;
}
