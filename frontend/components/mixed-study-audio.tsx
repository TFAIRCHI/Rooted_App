
"use client";

import { useEffect, useRef, useState } from "react";
import type { StudyNarrationStep } from "../../backend/contracts/study-narration";
import type { GuidedVideoPlayback } from "./study-video-player";

export type NarrationVideo = GuidedVideoPlayback & { blockId: string };

export function MixedStudyAudio({ audioUrl, steps, onVideoChange }: {
  audioUrl: string;
  steps: StudyNarrationStep[];
  onVideoChange: (video: NarrationVideo | null) => void;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const cursor = useRef(0);
  const attempt = useRef(0);
  const [part, setPart] = useState(0);
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [message, setMessage] = useState("");
  const step = steps[part];

  useEffect(() => {
    const player = audio.current;
    const stop = () => {
      attempt.current++;
      player?.pause();
      onVideoChange(null);
      setRunning(false);
    };
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      attempt.current++;
      player?.pause();
    };
  }, [onVideoChange]);

  function playPart(index: number, resume = false) {
    const player = audio.current;
    if (!player) return;
    const token = ++attempt.current;
    const next = steps[index];
    cursor.current = index;
    setPart(index);
    setRunning(Boolean(next));
    setMessage("");
    onVideoChange(null);
    if (!next) return;
    if (next.kind === "video") {
      player.pause();
      if (!next.available) {
        playPart(index + 1);
        setMessage("An unavailable video was skipped.");
        return;
      }
      const advance = () => {
        if (attempt.current === token) playPart(index + 1);
      };
      onVideoChange({
        blockId: next.blockId, restart: !resume, onComplete: advance,
        onUnavailable: () => {
          if (attempt.current !== token) return;
          advance();
          setMessage("An unavailable video was skipped.");
        },
      });
      return;
    }
    if (!resume || !player.getAttribute("src") || player.error) {
      const url = new URL(audioUrl, window.location.href);
      url.searchParams.set("part", String(index));
      player.src = url.href;
    }
    player.playbackRate = speed;
    void player.play().catch(() => {
      if (attempt.current !== token) return;
      setRunning(false);
      setMessage("Press Resume listening to continue.");
    });
  }

  function toggle() {
    if (running) {
      attempt.current++;
      audio.current?.pause();
      onVideoChange(null);
      setRunning(false);
    } else {
      playPart(step ? part : 0, Boolean(step));
    }
  }

  return <div className="study-audio study-audio-persistent" role="group" aria-label="Study playback">
    <audio ref={audio} preload="none" aria-label="Study narration"
      onEnded={() => { if (running && step?.kind === "audio") playPart(cursor.current + 1); }}
      onError={() => {
        setRunning(false);
        setMessage("This part of the narration couldn’t load. Resume to retry or skip this part.");
      }}
    />
    <div className="study-audio-actions">
      <button type="button" onClick={toggle}>{running ? "Pause listening" : (!step || part === 0 && !message) ? "Play audio" : "Resume listening"}</button>
      <select aria-label="Narration speed" value={speed} onChange={event => {
        const rate = Number(event.currentTarget.value);
        setSpeed(rate);
        if (audio.current) audio.current.playbackRate = rate;
      }}>
        {[0.75, 1, 1.25, 1.5, 2].map(rate => <option key={rate} value={rate}>{rate}×</option>)}
      </select>
      {step?.kind === "video" && <button type="button" onClick={() => playPart(part + 1)}>Skip video</button>}
      {step?.kind === "audio" && message && <button type="button" onClick={() => playPart(part + 1)}>Skip this part</button>}
    </div>
    <p className="study-audio-status" role="status">{message || (step?.kind === "video"
      ? `Video · ${step.title}`
      : !step ? "You’ve reached the end of the study audio."
      : "Narration and study videos play in order.")}</p>
  </div>;
}
