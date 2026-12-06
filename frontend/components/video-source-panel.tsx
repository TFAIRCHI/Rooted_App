"use client";

import { useState } from "react";
import { formatVideoTime, type VideoCandidate, type VideoSource, type VideoSourceController, type VideoSourceRole } from "../lib/video-sources";
import { CreatorIcon } from "./creator-icons";
import { StudyVideoPlayer } from "./study-video-player";
import styles from "./study-video.module.css";

const statusLabels: Record<VideoSource["status"], string> = {
  validating: "Checking availability",
  available: "Available for playback",
  queued: "Waiting for analysis",
  analyzing: "Finding teaching segments",
  ready: "Analysis complete",
  failed: "Analysis failed",
  cancelled: "Analysis cancelled",
  unavailable: "Playback unavailable",
};
const maxTranscriptBytes = 150_000;

type PanelProps = {
  controller: VideoSourceController;
  csrf: string;
  studyId?: string;
  disabled?: boolean;
  selectedIds?: string[];
  selectionLimitReached?: boolean;
  onSelect?: (id: string, checked: boolean) => void;
  onInsert?: (source: VideoSource, candidate: VideoCandidate) => void;
  referencedIds?: ReadonlySet<string>;
  canAnalyze?: boolean;
  policySettingsHref?: string;
  open?: boolean;
  onToggle?: (open: boolean) => void;
  initialUrl?: string;
};

export function VideoSourcePanel({ controller, csrf, studyId, disabled, selectedIds, selectionLimitReached, onSelect, onInsert, referencedIds, canAnalyze = true, policySettingsHref, open, onToggle, initialUrl }: PanelProps) {
  const [url, setUrl] = useState(initialUrl ?? "");
  const [role, setRole] = useState<VideoSourceRole | "">("");
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function mutate(key: string, method: string, path: string, body?: unknown) {
    if (pending || disabled) return;
    setPending(key);
    setError("");
    setNotice("");
    try {
      const result = await controller.mutate(method, csrf, path, body);
      if (key === "add") {
        setUrl("");
        setRole("");
        if (result) onSelect?.(result.id, true);
        setNotice("Video source selected.");
      } else if (method === "DELETE") {
        onSelect?.(key, false);
        setNotice("Video source removed.");
      }
      return result;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "The video source could not be updated.");
    } finally {
      setPending("");
    }
  }

  if (controller.enabled === false) return null;
  return (
    <details className={styles.sources} open={open} onToggle={event => onToggle?.(event.currentTarget.open)}>
      <summary>
        <CreatorIcon name="video" size={17} />
        <span>Video sources</span>
        {controller.items.length > 0 && <small>{controller.items.length} added</small>}
      </summary>
      <div className={styles.sourceContent}>
        {controller.error && <p role="alert">{controller.error} <button type="button" onClick={controller.reload}>Refresh</button></p>}
        {controller.enabled === null && !controller.error && <p role="status">Checking video availability…</p>}
        {controller.enabled && <>
          {!controller.metadataConfigured && <p>Video availability checks are unavailable in this environment.</p>}
          {canAnalyze && controller.youtubeAnalysisRequiresApproval && <p role="status">
            Your church’s approval for YouTube link analysis is pending.
            {policySettingsHref && <> <a href={policySettingsHref}>Review video settings</a></>}
          </p>}
          <div className={styles.sourceForm}>
            <label>YouTube link<input type="url" autoComplete="off" value={url} maxLength={2048} placeholder="https://www.youtube.com/watch?v=…" disabled={disabled || !controller.metadataConfigured} onChange={event => setUrl(event.target.value)} /></label>
            <label>Teaching role<select value={role} disabled={disabled || !controller.metadataConfigured} onChange={event => setRole(event.target.value as VideoSourceRole | "")}>
              <option value="">Choose a role</option>
              <option value="primary">Primary</option>
              <option value="supplemental">Supplemental</option>
            </select></label>
            <button type="button" disabled={disabled || !controller.metadataConfigured || !!pending || !url.trim() || !role} onClick={() => void mutate("add", "POST", "", { url: url.trim(), role, ...(studyId ? { studyId } : {}) })}>{pending === "add" ? "Adding…" : "Add video"}</button>
          </div>
          {error && <p role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          {selectionLimitReached && <p>Up to five videos can be used in one Co-Writer request.</p>}
          {controller.items.length > 0 && <ul className={styles.sourceList}>
            {controller.items.map(source => <li key={source.id}>
              <VideoSourceEntry
                source={source}
                active={open !== false}
                disabled={disabled || !!pending}
                selected={selectedIds?.includes(source.id)}
                onSelect={onSelect}
                selectionLimitReached={selectionLimitReached}
                onInsert={onInsert}
                canAnalyzeTranscript={canAnalyze && controller.transcriptAnalysisEnabled}
                canAnalyzeYoutube={canAnalyze && controller.youtubeAnalysisEnabled && source.youtubeAnalysisEligible === true}
                inUse={referencedIds?.has(source.id)}
                update={(method, suffix, body) => mutate(source.id, method, `/${source.id}${suffix}`, body)}
              />
            </li>)}
          </ul>}
        </>}
      </div>
    </details>
  );
}

function VideoSourceEntry({ source, active, disabled, selected, onSelect, selectionLimitReached, onInsert, inUse, canAnalyzeTranscript, canAnalyzeYoutube, update }: {
  source: VideoSource;
  active: boolean;
  disabled?: boolean;
  selected?: boolean;
  onSelect?: PanelProps["onSelect"];
  selectionLimitReached?: boolean;
  onInsert?: PanelProps["onInsert"];
  inUse?: boolean;
  canAnalyzeTranscript: boolean;
  canAnalyzeYoutube: boolean;
  update: (method: string, suffix: string, body?: unknown) => Promise<unknown>;
}) {
  const [transcript, setTranscript] = useState("");
  const [transcriptRightsConfirmed, setTranscriptRightsConfirmed] = useState(false);
  const [videoRightsConfirmed, setVideoRightsConfirmed] = useState(false);
  const [fileError, setFileError] = useState("");
  const [preview, setPreview] = useState("");
  const name = source.title || `YouTube video ${source.videoId}`;
  const analyzing = source.status === "queued" || source.status === "analyzing";
  const checking = source.status === "validating";
  const noCompleteClips = !!source.analysis && !source.analysis.candidates.some(candidate => candidate.contextComplete !== false);
  const canStartAnalysis = source.playbackAvailable && !analyzing && (source.status !== "ready" || noCompleteClips);
  const youtubeAnalysis = source.analysis?.provenance
    ? source.analysis.provenance === "youtube_gemini"
    : source.analysisMode === "youtube";
  const status = source.status === "failed" && !source.playbackAvailable ? "Availability check failed"
    : source.status === "queued" && youtubeAnalysis ? "Waiting for video analysis"
      : source.status === "analyzing" && youtubeAnalysis ? "Analyzing video"
        : statusLabels[source.status];
  const canRetry = !source.playbackAvailable || (source.analysisMode === "youtube" ? canAnalyzeYoutube : canAnalyzeTranscript);
  const retryable = canRetry && !!source.jobId && (source.status === "failed" || !source.playbackAvailable && (source.status === "cancelled" || source.status === "unavailable"));
  const transcriptTooLarge = new TextEncoder().encode(transcript).length > maxTranscriptBytes;

  async function readTranscript(file?: File) {
    if (!file) return;
    setFileError("");
    if (file.size > maxTranscriptBytes || !/\.(srt|vtt)$/i.test(file.name)) {
      setFileError("Choose a WebVTT or SRT transcript no larger than 150 KB.");
      return;
    }
    try {
      setTranscript(await file.text());
      setTranscriptRightsConfirmed(false);
    } catch {
      setFileError("The transcript file could not be read.");
    }
  }

  return <>
    <div className={styles.sourceHeading}>
      <div>
        <strong><a href={"https://www.youtube.com/watch?v=" + encodeURIComponent(source.videoId)} target="_blank" rel="noopener noreferrer">{name}</a></strong>
        {(source.channel || source.durationSeconds) && <small>{[source.channel, source.durationSeconds && formatVideoTime(source.durationSeconds)].filter(Boolean).join(" · ")}</small>}
      </div>
      <span className={styles.status} role="status">{status}</span>
    </div>
    {source.message && <p>{source.message}</p>}
    {onSelect && <label className={styles.check}><input type="checkbox" checked={!!selected} disabled={disabled || !selected && selectionLimitReached} onChange={event => onSelect(source.id, event.target.checked)} /> Use in this conversation</label>}
    {selected && source.role === "primary" && !source.analysis && <p>{canAnalyzeYoutube || canAnalyzeTranscript || analyzing || checking
      ? "Finish analyzing this primary source before asking the Co-Writer to use it."
      : "Video analysis is unavailable for this source. You can use reviewed text as the primary source."}</p>}
    <div className={styles.actions}>
      <label className={styles.role}>Teaching role
        <select aria-label={`Teaching role for ${name}`} value={source.role} disabled={disabled} onChange={event => void update("PATCH", "", { role: event.target.value })}>
          <option value="primary">Primary</option><option value="supplemental">Supplemental</option>
        </select>
      </label>
      {(analyzing || checking) && <button type="button" disabled={disabled} onClick={() => void update("POST", "/cancel")}>{checking ? "Cancel check" : "Cancel analysis"}</button>}
      {retryable && <button type="button" disabled={disabled} onClick={() => void update("POST", "/retry")}>{source.playbackAvailable ? "Retry analysis" : "Retry check"}</button>}
      {!inUse && !analyzing && !checking && <button type="button" disabled={disabled} onClick={() => void update("DELETE", "")}>Remove source</button>}
    </div>
    {canAnalyzeYoutube && canStartAnalysis && <details className={styles.findings}>
      <summary>{noCompleteClips ? "Run YouTube analysis again" : "Analyze from YouTube"}</summary>
      <p>Use the linked recording to identify teaching themes and suggested playback ranges.</p>
      <label className={styles.check}><input type="checkbox" checked={videoRightsConfirmed} disabled={disabled} onChange={event => setVideoRightsConfirmed(event.target.checked)} /> I have permission to submit this video for AI analysis.</label>
      <button type="button" disabled={disabled || !videoRightsConfirmed} onClick={async () => {
        if (await update("POST", "/analyze", { mode: "youtube", rightsConfirmed: true, ...(noCompleteClips ? { reanalyze: true } : {}) })) setVideoRightsConfirmed(false);
      }}>Analyze video</button>
    </details>}
    {canAnalyzeTranscript && canStartAnalysis && <details className={styles.findings}>
      <summary>Analyze an authorized transcript</summary>
      <p>Use a timestamped transcript that matches this recording. The analysis uses spoken text, so preview the video before using a suggested segment.</p>
      <label>WebVTT or SRT file<input type="file" accept=".vtt,.srt,text/vtt,application/x-subrip" disabled={disabled} onChange={event => { void readTranscript(event.target.files?.[0]); event.target.value = ""; }} /></label>
      {fileError && <p role="alert">{fileError}</p>}
      <label>Or paste timestamped transcript<textarea rows={4} maxLength={maxTranscriptBytes} value={transcript} disabled={disabled} onChange={event => { setTranscript(event.target.value); setTranscriptRightsConfirmed(false); }} /></label>
      {transcriptTooLarge && <p role="alert">The transcript must be 150 KB or smaller.</p>}
      <label className={styles.check}><input type="checkbox" checked={transcriptRightsConfirmed} disabled={disabled} onChange={event => setTranscriptRightsConfirmed(event.target.checked)} /> I have permission to submit this transcript for AI analysis.</label>
      <button type="button" disabled={disabled || !transcriptRightsConfirmed || !transcript.trim() || transcriptTooLarge} onClick={async () => {
        if (await update("POST", "/analyze", { transcript, rightsConfirmed: true })) {
          setTranscript("");
          setTranscriptRightsConfirmed(false);
        }
      }}>Analyze transcript</button>
    </details>}
    {source.analysis && <details className={styles.findings} onToggle={event => { if (!event.currentTarget.open) setPreview(""); }}>
      <summary>{source.analysis.candidates.length ? `Teaching segments (${source.analysis.candidates.length})` : "Analysis findings"}</summary>
      <small>{youtubeAnalysis ? "Analyzed from the YouTube recording" : "Analyzed from an authorized transcript"}</small>
      <p>{source.analysis.summary}</p>
      {source.analysis.themes.length > 0 && <p><strong>Themes</strong> · {source.analysis.themes.join(" · ")}</p>}
      {noCompleteClips && <p>Analysis finished without a usable clip. Run it again or preview the recording and add a range in Study Studio.</p>}
      <ul className={styles.candidates}>{source.analysis.candidates.map(candidate => <li key={candidate.id}>
        <strong>{candidate.title}</strong>
        <small>{formatVideoTime(candidate.startSeconds)}–{formatVideoTime(candidate.endSeconds)}</small>
        <p>{candidate.summary}</p>
        {candidate.contextFlags.length > 0 && <p className={styles.caution}>{candidate.contextFlags.join(" ")}</p>}
        <div className={styles.actions}>
          {source.playbackAvailable && <button type="button" aria-expanded={preview === candidate.id} onClick={() => setPreview(previous => previous === candidate.id ? "" : candidate.id)}>{preview === candidate.id ? "Close preview" : "Preview segment"}</button>}
          {onInsert && <button type="button" disabled={disabled || !source.playbackAvailable} onClick={() => onInsert(source, candidate)}>Add to study</button>}
        </div>
        {active && preview === candidate.id && <StudyVideoPlayer videoId={source.videoId} title={candidate.title} startSeconds={candidate.startSeconds} endSeconds={candidate.endSeconds} />}
      </li>)}</ul>
    </details>}
  </>;
}
