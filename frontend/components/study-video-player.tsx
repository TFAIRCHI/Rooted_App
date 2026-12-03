"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./study-video-player.module.css";

type YouTubePlayer = {
  destroy(): void;
  getCurrentTime(): number;
  getPlayerState(): number;
  pauseVideo(): void;
  playVideo(): void;
  loadVideoById(range: { videoId: string; startSeconds: number; endSeconds?: number }): void;
};
type PlayerApi = { Player: new (frame: HTMLIFrameElement, options: {
  events: {
    onReady: () => void;
    onError: (event?: { data?: number }) => void;
    onStateChange: (event: { data: number }) => void;
    onAutoplayBlocked: () => void;
  };
}) => YouTubePlayer };
const playing = 1;
const boundaryCheckIntervalMs = 250;
type YouTubeWindow = Window & {
  YT?: PlayerApi;
  onYouTubeIframeAPIReady?: () => void;
};
const playerLoads = new WeakMap<Window, Promise<PlayerApi>>();

function loadPlayerApi(document: Document) {
  const browser = document.defaultView as YouTubeWindow;
  if (browser.YT?.Player) return Promise.resolve(browser.YT);
  const loading = playerLoads.get(browser);
  if (loading) return loading;
  const request = new Promise<PlayerApi>((resolve, reject) => {
    const previous = browser.onYouTubeIframeAPIReady;
    browser.onYouTubeIframeAPIReady = () => {
      if (browser.YT?.Player) resolve(browser.YT);
      previous?.();
    };
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.addEventListener("error", () => {
      script.remove();
      reject(new Error("YouTube player API unavailable"));
    }, { once: true });
    document.head.appendChild(script);
  });
  playerLoads.set(browser, request);
  request.catch(() => { playerLoads.delete(browser); });
  return request;
}

export type GuidedVideoPlayback = {
  restart: boolean;
  onComplete: () => void;
  onUnavailable: () => void;
};

export type StudyVideoPlayerProps = {
  videoId: string;
  title: string;
  startSeconds?: number;
  endSeconds?: number;
  draftPreview?: boolean;
  guided?: GuidedVideoPlayback;
};

export function videoTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

export function StudyVideoPlayer(props: StudyVideoPlayerProps) {
  const {videoId, startSeconds = 0, endSeconds} = props;
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId) || !Number.isSafeInteger(startSeconds) || startSeconds < 0 ||
    (endSeconds !== undefined && (!Number.isSafeInteger(endSeconds) || endSeconds <= startSeconds))) {
    return <p role="status">This playback range is unavailable.</p>;
  }
  return <YouTubeRange key={`${videoId}:${startSeconds}:${endSeconds}`} {...props} startSeconds={startSeconds} />;
}

function playbackError(code: number, draftPreview: boolean) {
  if (code === 101 || code === 150) return "The video owner has disabled embedded playback. You can try opening it on YouTube.";
  if (code === 100) return "YouTube reports that this video is private or has been removed.";
  if (draftPreview) return "YouTube couldn’t load playback in this draft preview. You can open the selected starting point on YouTube to review the clip.";
  return "This video can’t play here. You can open it on YouTube and continue reading the study.";
}

function YouTubeRange({videoId, title, startSeconds, endSeconds, draftPreview = false, guided}: StudyVideoPlayerProps & {startSeconds: number}) {
  const boundary = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const guidance = useRef<GuidedVideoPlayback | undefined>(undefined);
  const [ready, setReady] = useState(false);
  const [awaitingPlay, setAwaitingPlay] = useState(false);
  useEffect(() => { guidance.current = guided; }, [guided]);
  const [canEmbed, setCanEmbed] = useState(false);
  const [errorCode, setErrorCode] = useState<number | null>(null);
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}&t=${startSeconds}s`;
  useEffect(() => {
    const element = boundary.current;
    if (!element) return;
    const resize = () => setCanEmbed(element.clientWidth >= 200);
    resize();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(resize);
      observer.observe(element);
      return () => observer.disconnect();
    }
  }, []);
  useEffect(() => {
    const container = host.current;
    if (!container || !canEmbed) return;
    const document = container.ownerDocument;
    const browser = document.defaultView;
    if (!browser) return;
    let active = true;
    let boundaryCheck: number | undefined;
    const unavailable = (code = 0) => {
      if (!active) return;
      browser.clearInterval(boundaryCheck);
      setErrorCode(code);
      guidance.current?.onUnavailable();
    };
    const params = new URLSearchParams({ enablejsapi: "1", playsinline: "1", origin: window.location.origin });
    if (startSeconds) params.set("start", String(startSeconds));
    if (endSeconds) params.set("end", String(endSeconds));
    const frame = document.createElement("iframe");
    frame.src = `https://www.youtube-nocookie.com/embed/${videoId}?${params}`;
    frame.title = `YouTube video: ${title}`;
    frame.loading = "lazy";
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.addEventListener("error", () => unavailable());
    container.replaceChildren(frame);
    let player: YouTubePlayer | undefined;
    void loadPlayerApi(document).then(api => {
      if (!active) return;
      const embeddedPlayer = new api.Player(frame, { events: {
        onReady: () => { if (active) setReady(true); },
        onError: event => unavailable(event?.data),
        onStateChange: ({ data }) => {
          if (!active || !guidance.current) return;
          if (data === playing) setAwaitingPlay(false);
          if (data === 0) guidance.current.onComplete();
        },
        onAutoplayBlocked: () => { if (active && guidance.current) setAwaitingPlay(true); },
      } });
      playerRef.current = embeddedPlayer;
      player = embeddedPlayer;
      if (endSeconds !== undefined) {
        // Seeking can clear YouTube’s native stop point. Check the original video clock.
        boundaryCheck = browser.setInterval(() => {
          if (embeddedPlayer.getPlayerState?.() === playing && embeddedPlayer.getCurrentTime() >= endSeconds) {
            embeddedPlayer.pauseVideo();
            guidance.current?.onComplete();
          }
        }, boundaryCheckIntervalMs);
      }
    }).catch(() => { /* Native iframe controls and the source link remain available. */ });
    return () => {
      active = false;
      browser.clearInterval(boundaryCheck);
      playerRef.current = null;
      player?.destroy();
      container.replaceChildren();
    };
  }, [canEmbed, videoId, startSeconds, endSeconds, title]);
  useEffect(() => {
    if (!guided) return;
    if (errorCode !== null) {
      guided.onUnavailable();
      return;
    }
    const element = host.current;
    const browser = element?.ownerDocument.defaultView;
    const player = playerRef.current;
    if (!element || !browser) return;
    element.scrollIntoView({ block: "center", behavior: "instant" });
    if (!canEmbed || !ready || !player) {
      const timer = browser.setTimeout(() => setAwaitingPlay(true), 6000);
      return () => browser.clearTimeout(timer);
    }
    setAwaitingPlay(false);
    const document = element.ownerDocument;
    let visible = false;
    let requested = false;
    const playWhenVisible = () => {
      if (requested || !visible || document.visibilityState !== "visible") return;
      requested = true;
      if (guided.restart) player.loadVideoById({ videoId, startSeconds, endSeconds });
      else player.playVideo();
    };
    const observer = browser.IntersectionObserver && new browser.IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio > 0.5;
      playWhenVisible();
    }, { threshold: [0.51] });
    observer?.observe(element);
    document.addEventListener("visibilitychange", playWhenVisible);
    const timer = browser.setTimeout(() => {
      if (player.getPlayerState?.() !== playing) setAwaitingPlay(true);
    }, 6000);
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", playWhenVisible);
      browser.clearTimeout(timer);
      if (playerRef.current === player) player.pauseVideo();
    };
  }, [guided, canEmbed, ready, errorCode, videoId, startSeconds, endSeconds]);
  return <div className={styles.video} ref={boundary}>
    <div className={styles.viewport} ref={host} hidden={!canEmbed || errorCode !== null} />
    {errorCode !== null && <p role="status" className={styles.failure}>{playbackError(errorCode, draftPreview)}</p>}
    {guided && <div className={styles.details}>
      {awaitingPlay && <span role="status">Press Play on the video or skip it to continue listening.</span>}
      <button type="button" onClick={guided.onComplete}>Skip video and continue listening</button>
    </div>}
    <div className={styles.details}>
      {endSeconds !== undefined && <span>{videoTime(endSeconds - startSeconds)} selected playback</span>}
      <a href={watchUrl} target="_blank" rel="noopener noreferrer">Watch on YouTube</a>
    </div>
  </div>;
}
