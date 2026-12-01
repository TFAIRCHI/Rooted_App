"use client";
import { useEffect, useRef, useState } from "react";

export function StudyAudio({ audioUrl, studyId, storageId }: { audioUrl?: string; studyId: string; storageId?: string }) {
  if (audioUrl && storageId) {
    return <PersistentStudyAudio key={storageId} audioUrl={audioUrl} storageId={storageId} />;
  }
  return <LegacyStudyAudio audioUrl={audioUrl} studyId={studyId} />;
}

function LegacyStudyAudio({audioUrl,studyId}:{audioUrl?:string;studyId:string}){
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

const audioRates = [0.75, 1, 1.25, 1.5, 2];
const audioError = "Audio may still be preparing or temporarily unavailable. Try again shortly. You can read the full study below.";

function timeLabel(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function savedAudioPosition(key: string) {
  try {
    const time = Number(localStorage.getItem(key));
    if (Number.isFinite(time) && time > 0) return time;
  } catch { /* Playback still works when storage is blocked. */ }
  return 0;
}

function PersistentStudyAudio({ audioUrl, storageId }: { audioUrl: string; storageId: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const pendingResume = useRef<number | null>(null);
  const lastSavedSecond = useRef(0);
  const [saved, setSaved] = useState(0);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const key = `rooted:audio-position:public:${storageId}`;

  useEffect(() => {
    const player = audio.current;
    setSaved(savedAudioPosition(key));

    function unload() {
      if (!player?.hasAttribute("src")) return;
      writeAudioPosition(player, key, pendingResume.current);
      player.pause();
      player.removeAttribute("src");
      player.load();
      pendingResume.current = null;
    }

    function restore(event: PageTransitionEvent) {
      if (!event.persisted) return;
      setSaved(savedAudioPosition(key));
      setPosition(0);
      setDuration(0);
      setPlaying(false);
      setStarting(false);
      setError("");
    }

    window.addEventListener("pagehide", unload);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("pagehide", unload);
      window.removeEventListener("pageshow", restore);
      unload();
    };
  }, [key]);

  function start() {
    const player = audio.current;
    if (!player) return;
    if (playing || starting) {
      player.pause();
      setStarting(false);
      return;
    }

    setStarting(true);
    setError("");
    player.defaultPlaybackRate = speed;
    player.playbackRate = speed;
    if (!player.hasAttribute("src") || player.error || error) {
      pendingResume.current = savedAudioPosition(key);
      lastSavedSecond.current = pendingResume.current;
      player.src = audioUrl;
      // Setting src triggers the resource selection algorithm. Calling play in
      // the same user action also works in browsers that require activation.
    }
    void player.play().catch(reason => {
      if (!player.hasAttribute("src") || reason?.name === "AbortError") return;
      setStarting(false);
      setPlaying(false);
      setError(audioError);
    });
  }

  function readMetadata(player: HTMLAudioElement) {
    const mediaDuration = Number.isFinite(player.duration) ? player.duration : 0;
    setDuration(mediaDuration);
    const resume = pendingResume.current;
    if (resume === null) return;
    // Finished or stale positions start at the beginning.
    if (resume > 0 && resume < mediaDuration) player.currentTime = resume;
    pendingResume.current = null;
    setPosition(player.currentTime);
  }

  function savePosition(player: HTMLAudioElement) {
    writeAudioPosition(player, key, pendingResume.current);
    if (Number.isFinite(player.currentTime) && pendingResume.current === null) {
      lastSavedSecond.current = player.currentTime;
      setSaved(player.ended ? 0 : player.currentTime);
    }
  }

  function seek(time: number) {
    const player = audio.current;
    if (!player || !duration) return;
    player.currentTime = Math.min(duration, Math.max(0, time));
    setPosition(player.currentTime);
  }

  return <div className="study-audio study-audio-persistent" role="group" aria-label="Listen to this study">
    <strong>Listen to this study</strong>
    <audio ref={audio} preload="none" aria-label="Study narration"
      onLoadedMetadata={event => readMetadata(event.currentTarget)}
      onDurationChange={event => {
        const next = event.currentTarget.duration;
        setDuration(Number.isFinite(next) ? next : 0);
      }}
      onPlaying={() => { setPlaying(true); setStarting(false); setError(""); }}
      onPause={event => { setPlaying(false); setStarting(false); savePosition(event.currentTarget); }}
      onEnded={event => { setPlaying(false); savePosition(event.currentTarget); }}
      onError={() => { setPlaying(false); setStarting(false); setError(audioError); }}
      onSeeked={event => savePosition(event.currentTarget)}
      onTimeUpdate={event => {
        const player = event.currentTarget;
        setPosition(player.currentTime);
        if (Math.abs(player.currentTime - lastSavedSecond.current) >= 5) savePosition(player);
      }}
    />
    <div className="study-audio-actions">
      <button type="button" onClick={start}>{playing || starting ? "Pause" : error ? "Try audio again" : saved > 0 ? "Resume audio" : "Play audio"}</button>
      <button type="button" disabled={!duration} onClick={() => seek((audio.current?.currentTime ?? 0) - 15)}>Back 15s</button>
      <select aria-label="Narration speed" value={speed} onChange={event => {
        const next = Number(event.currentTarget.value);
        setSpeed(next);
        if (audio.current) audio.current.playbackRate = next;
      }}>
        {audioRates.map(rate => <option key={rate} value={rate}>{rate}×</option>)}
      </select>
    </div>
    <div className="study-audio-timeline">
      <input type="range" aria-label="Audio position" aria-valuetext={`${timeLabel(position)} of ${timeLabel(duration)}`}
        min={0} max={Math.ceil(duration)} value={Math.floor(position)} disabled={!duration}
        onChange={event => seek(Number(event.currentTarget.value))} />
      <span aria-hidden="true">{timeLabel(position)} / {timeLabel(duration)}</span>
    </div>
    <p className="study-audio-status" role="status">
      {error || (starting ? "Preparing audio…" : "Audio stops when you leave the study. Background playback and saved position depend on your browser.")}
    </p>
  </div>;
}

function writeAudioPosition(player: HTMLAudioElement, key: string, pendingResume: number | null) {
  if (!player.hasAttribute("src") || player.readyState < HTMLMediaElement.HAVE_METADATA || pendingResume !== null) return;
  try {
    if (player.ended || player.currentTime === 0) localStorage.removeItem(key);
    else if (Number.isFinite(player.currentTime)) localStorage.setItem(key, String(player.currentTime));
  } catch { /* Playback still works when storage is blocked. */ }
}
