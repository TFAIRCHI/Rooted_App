import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "./api";

export type VideoSourceRole = "primary" | "supplemental";
export type VideoAnalysisMode = "youtube" | "transcript";
export type VideoCandidate = {
  id: string;
  startSeconds: number;
  endSeconds: number;
  title: string;
  summary: string;
  rationale: string;
  spokenScriptureReferences: string[];
  inferredScriptureReferences: string[];
  contextFlags: string[];
  contextComplete?: boolean;
};
export type VideoSource = {
  id: string;
  studyId: string | null;
  role: VideoSourceRole;
  videoId: string;
  url: string;
  title: string | null;
  channel: string | null;
  durationSeconds: number | null;
  thumbnailUrl: string | null;
  status: "validating" | "available" | "queued" | "analyzing" | "ready" | "failed" | "cancelled" | "unavailable";
  message: string | null;
  playbackAvailable: boolean;
  youtubeAnalysisEligible?: boolean;
  analysisMode?: VideoAnalysisMode | null;
  analysis: { themes: string[]; summary: string; candidates: VideoCandidate[]; provenance?: "authorized_transcript" | "youtube_gemini" } | null;
  jobId: string | null;
};

export function formatVideoTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = seconds % 60;
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`
    : `${minutes}:${String(remainder).padStart(2, "0")}`;
}

export function videoPolicySettingsHref(churchId: string, caps: readonly string[]) {
  if (caps.includes("policy:manage") || (caps.includes("settings:manage") && caps.includes("privacy:manage"))) {
    return "/settings/integrations?church=" + encodeURIComponent(churchId) + "#study-video-policy";
  }
}

const changedEvent = "rooted:video-sources-changed";
const activeStatuses = new Set(["validating", "queued", "analyzing"]);

type SourceList = {
  enabled: boolean;
  metadataConfigured?: boolean;
  transcriptAnalysisEnabled?: boolean;
  youtubeAnalysisEnabled?: boolean;
  youtubeAnalysisRequiresApproval?: boolean;
  items: VideoSource[];
};

export function useVideoSources(churchId?: string, studyId?: string, active = true) {
  const [snapshot, setSnapshot] = useState<{ scope: string; data: SourceList | null; error?: string } | null>(null);
  const [refresh, setRefresh] = useState(0);
  const prefix = churchId ? `/churches/${churchId}/video-sources` : "";
  const scope = prefix + (studyId ? `?studyId=${encodeURIComponent(studyId)}` : "");
  const view = snapshot?.scope === scope ? snapshot : null;
  const items = view?.data?.items ?? [];
  const pending = items.some(item => activeStatuses.has(item.status));

  useEffect(() => {
    if (!prefix || !active) return;
    let live = true;
    function load() {
      void api<SourceList>(scope).then(({ data }) => {
        if (!live) return;
        setSnapshot({ scope, data });
      }).catch(failure => {
        if (!live) return;
        if (failure instanceof ApiError && failure.status === 404) {
          setSnapshot({ scope, data: { enabled: false, items: [] } });
        } else {
          setSnapshot({ scope, data: null, error: failure instanceof Error ? failure.message : "Video sources could not be loaded." });
        }
      });
    }
    load();
    const timer = pending ? window.setInterval(() => {
      if (document.visibilityState !== "hidden") load();
    }, 3000) : null;
    return () => {
      live = false;
      if (timer !== null) window.clearInterval(timer);
    };
  }, [scope, prefix, active, pending, refresh]);

  useEffect(() => {
    if (!active || !prefix) return;
    function onChange(event: Event) {
      if ((event as CustomEvent<string>).detail === scope) setRefresh(value => value + 1);
    }
    window.addEventListener(changedEvent, onChange);
    return () => window.removeEventListener(changedEvent, onChange);
  }, [active, prefix, scope]);

  const mutate = useCallback(async (method: string, csrf: string, path = "", body?: unknown) => {
    const { data } = await api<VideoSource | null>(prefix + path, { method, csrf, body });
    setSnapshot(previous => {
      if (previous?.scope !== scope || !previous.data) return previous;
      const items = previous.data.items ?? [];
      let updated: VideoSource[];
      if (method === "DELETE") {
        updated = items.filter(item => path !== "/" + item.id);
      } else if (data?.id) {
        updated = items.some(item => item.id === data.id)
          ? items.map(item => item.id === data.id ? data : item)
          : [...items, data];
      } else {
        return previous;
      }
      return { scope, data: { ...previous.data, items: updated } };
    });
    window.dispatchEvent(new CustomEvent(changedEvent, { detail: scope }));
    return data;
  }, [prefix, scope]);

  return {
    enabled: view?.data ? view.data.enabled === true : null,
    metadataConfigured: view?.data?.metadataConfigured === true,
    transcriptAnalysisEnabled: view?.data?.transcriptAnalysisEnabled === true,
    youtubeAnalysisEnabled: view?.data?.youtubeAnalysisEnabled === true,
    youtubeAnalysisRequiresApproval: view?.data?.youtubeAnalysisRequiresApproval === true,
    items,
    error: view?.error ?? "",
    mutate,
    reload: () => setRefresh(value => value + 1),
  };
}

export type VideoSourceController = ReturnType<typeof useVideoSources>;
