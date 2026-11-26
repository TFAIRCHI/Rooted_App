"use client";
import { useEffect, useRef, useState } from "react";

export function StudyAudio({audioUrl,studyId}:{audioUrl?:string;studyId:string}){
  const audio=useRef<HTMLAudioElement>(null);
  const [error,setError]=useState("");
  useEffect(()=>{
    const player=audio.current;setError("");
    const stop=()=>{if(player){player.pause();player.removeAttribute("src");player.load();}};
    const restore=()=>{if(player&&audioUrl)player.src=audioUrl;};
    window.addEventListener("pagehide",stop);window.addEventListener("pageshow",restore);
    return()=>{window.removeEventListener("pagehide",stop);window.removeEventListener("pageshow",restore);stop();};
  },[studyId,audioUrl]);
  return <div className="study-audio" role="group" aria-label="Listen to this study"><div><strong>Take the study with you.</strong></div>{audioUrl?<><audio ref={audio} key={audioUrl} controls preload="none" src={audioUrl} aria-label="Study narration" onError={()=>setError("Audio may still be preparing or temporarily unavailable. Try again shortly. You can read the full study below.")} onPlaying={()=>setError("")} style={{width:"100%"}} /><button type="button" onClick={()=>{if(audio.current){audio.current.pause();audio.current.currentTime=0;}}}>Stop</button>{error&&<button type="button" onClick={()=>{const player=audio.current;if(player){player.src=audioUrl;player.load();void player.play().catch(()=>setError("Audio is temporarily unavailable. Please try again shortly."));}}}>Try audio again</button>}</>:null}<p className="study-audio-status" role="status">{!audioUrl?"Natural-voice audio is available on the published study.":error||"Press play to listen. The first listen may take a moment to prepare. Audio stops when you leave this study."}</p></div>;
}
