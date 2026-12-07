"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import type { Aggregate } from "../lib/types";

type ImageTask = { id:string; state:"queued"|"running"|"completed"|"failed"|"canceled"; kind:"generate"|"edit"; assetId:string|null; errorCode:string|null };
type ImageAsset = { id:string; width:number; height:number; status:"proposed"|"attached"|"rejected"; parentAssetId:string|null };

export function StudyImages({churchId,content,csrf,canEdit,beforeAttach,onAttached}:{churchId:string;content:Aggregate;csrf:string;canEdit:boolean;beforeAttach:()=>Promise<Aggregate|null>;onAttached:(aggregate:Aggregate)=>void}) {
  const path=`/churches/${churchId}/content/${content.id}/images`;
  const [assets,setAssets]=useState<ImageAsset[]>([]);
  const [configured,setConfigured]=useState(false);
  const [tasks,setTasks]=useState<ImageTask[]>([]);
  const [prompt,setPrompt]=useState("");
  const [altText,setAltText]=useState("");
  const [editId,setEditId]=useState<string|null>(null);
  const [rights,setRights]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const load=useCallback(async()=>{
    const [assetList,taskList]=await Promise.all([api<{configured:boolean;items:ImageAsset[]}>(path),api<{items:ImageTask[]}>(path+"/tasks")]);
    setAssets(assetList.data.items);setConfigured(assetList.data.configured);setTasks(taskList.data.items);
  },[path]);
  useEffect(()=>{let active=true;const refresh=async()=>{try{if(active)await load();}catch(failure){if(active)setError(failure instanceof Error?failure.message:"Image status is unavailable. Your study can still be edited.");}};void refresh();return()=>{active=false;};},[load]);
  useEffect(()=>{const timer=setInterval(()=>{if(document.visibilityState==='visible')void load().catch(()=>{});},5000);return()=>clearInterval(timer);},[load]);
  async function submit(){
    setBusy(true);setError("");
    try{
      const body=editId?{prompt,sourceAssetId:editId,rightsConfirmed:rights}:{prompt};
      await api<ImageTask>(path+"/tasks",{method:"POST",csrf,body,key:crypto.randomUUID()});
      setPrompt("");setRights(false);setEditId(null);await load();
    }catch(failure){setError(failure instanceof Error?failure.message:"Image task could not be started.");}finally{setBusy(false);}
  }
  async function attach(assetId:string){
    setBusy(true);setError("");
    try{
      const current=await beforeAttach();if(!current)throw new Error("Save the latest study changes before attaching an image.");
      const result=await api<Aggregate>(`${path}/${assetId}/attach`,{method:"POST",csrf,etag:current.etag,body:{altText}});
      onAttached(result.data);setAltText("");await load();
    }catch(failure){setError(failure instanceof Error?failure.message:"Image could not be attached.");}finally{setBusy(false);}
  }
  async function cancel(taskId:string){
    setBusy(true);setError("");
    try{await api(`${path}/tasks/${taskId}/cancel`,{method:"POST",csrf});await load();}catch(failure){setError(failure instanceof Error?failure.message:"Task could not be canceled.");}finally{setBusy(false);}
  }
  return <section className="reading-preview" aria-label="Study images">
    <h3>Study images</h3><p>Generate an illustration, review it, then attach it to a new draft revision. A reviewer must approve the revised study before publication.</p>
    {error&&<p role="alert">{error}</p>}
    {canEdit&&!configured&&<p>Image generation is waiting for server configuration.</p>}
    {canEdit&&configured&&<div><label>Image request<textarea value={prompt} maxLength={4000} disabled={busy} onChange={event=>setPrompt(event.target.value)} placeholder="Describe an illustration for this study" /></label>
      {editId&&<label><input type="checkbox" checked={rights} onChange={event=>setRights(event.target.checked)} /> I confirm I have the right to edit this image.</label>}
      <button type="button" disabled={busy||!prompt.trim()||!!editId&&!rights} onClick={()=>void submit()}>{editId?"Request image edit":"Generate image"}</button>
      {editId&&<button type="button" disabled={busy} onClick={()=>{setEditId(null);setRights(false);}}>Cancel edit choice</button>}</div>}
    {tasks.length>0&&<ul>{tasks.map(task=><li key={task.id}>{task.kind} · {task.state}{task.errorCode?` (${task.errorCode})`:""} {(task.state==="queued"||task.state==="running")&&canEdit&&<button type="button" disabled={busy} onClick={()=>void cancel(task.id)}>Cancel task</button>}</li>)}</ul>}
    {assets.map(asset=><figure key={asset.id}><img src={`/api/v1${path}/${asset.id}/file`} alt="Proposed study illustration awaiting a description" loading="lazy" style={{maxWidth:"100%",maxHeight:320}} /><figcaption>{asset.width} × {asset.height} · {asset.status}</figcaption>
      {canEdit&&<div><button type="button" disabled={busy} onClick={()=>{setEditId(asset.id);setRights(false);}}>Edit this image</button>
        <label>Description for readers<input value={altText} maxLength={500} onChange={event=>setAltText(event.target.value)} /></label>
        <button type="button" disabled={busy||altText.trim().length<10} onClick={()=>void attach(asset.id)}>Attach to study draft</button></div>}</figure>)}
  </section>;
}
