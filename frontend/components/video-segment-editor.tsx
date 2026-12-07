"use client";

import { useEffect, useRef, useState } from "react";
import type { StudyBlock } from "../lib/study-blocks";
import { formatVideoTime, type VideoCandidate, type VideoSource } from "../lib/video-sources";
import { StudyVideoPlayer } from "./study-video-player";
import styles from "./study-video.module.css";

export type VideoBlock = StudyBlock & { type: "video_segment"; video: NonNullable<StudyBlock["video"]> };
export type VideoReviewDecision = "approved" | "rejected";

export function isVideoBlock(block: StudyBlock): block is VideoBlock {
  return block.type === "video_segment" && !!block.video;
}

export function candidateBlock(source: VideoSource, candidate: VideoCandidate, id = crypto.randomUUID()): VideoBlock | null {
  if (!source.durationSeconds || !source.playbackAvailable) return null;
  return {
    id,
    type: "video_segment",
    title: candidate.title,
    text: "",
    video: {
      sourceId: source.id,
      videoId: source.videoId,
      durationSeconds: source.durationSeconds,
      startSeconds: candidate.startSeconds,
      endSeconds: candidate.endSeconds,
      candidateId: candidate.id,
      summary: candidate.summary,
      rationale: candidate.rationale,
      scriptureReferences: [...new Set([...candidate.spokenScriptureReferences, ...candidate.inferredScriptureReferences])],
      contextFlags: candidate.contextFlags,
      reviewStatus: "pending",
    },
  };
}

export function VideoSegmentReview({ block }: { block: VideoBlock }) {
  const [preview, setPreview] = useState(false);
  const { video } = block;
  return <details className={styles.review} onToggle={event => setPreview(event.currentTarget.open)}>
    <summary>
      <strong>{block.title}</strong>
      <small>{formatVideoTime(video.startSeconds)}–{formatVideoTime(video.endSeconds)} · {video.reviewStatus === "approved" ? "Contributor approved" : video.reviewStatus === "rejected" ? "Rejected" : "Pending contributor review"}</small>
    </summary>
    {video.summary && <p>{video.summary}</p>}
    {video.candidateId && <p>AI-suggested range. Check the start and end against the recording before approving the study.</p>}
    {video.rationale && <p><strong>Purpose in the study</strong> · {video.rationale}</p>}
    {video.scriptureReferences?.length ? <p><strong>Related Scripture</strong> · {video.scriptureReferences.join(", ")}</p> : null}
    {video.contextFlags?.length ? <p className={styles.caution}><strong>Review with care</strong> · {video.contextFlags.join(" ")}</p> : null}
    {preview && <StudyVideoPlayer videoId={video.videoId} title={block.title} startSeconds={video.startSeconds} endSeconds={video.endSeconds} />}
  </details>;
}

function readTime(value: string): number {
  const parts = value.trim().split(":");
  if (parts.length > 3 || !parts.every(part => /^\d{1,6}$/.test(part))) return NaN;
  if (parts.slice(1).some(part => Number(part) > 59)) return NaN;
  return parts.reduce((total, part) => total * 60 + Number(part), 0);
}

export function VideoSegmentEditor({ block, sources, disabled, active = true, onSave, onClose, onPendingChange }: {
  block?: VideoBlock;
  sources: VideoSource[];
  disabled: boolean;
  active?: boolean;
  onSave: (next: VideoBlock, decision?: VideoReviewDecision) => void;
  onClose?: () => void;
  onPendingChange?: (pending: boolean) => void;
}) {
  const [replacement, setReplacement] = useState<VideoBlock | null>(null);
  const [sourceId, setSourceId] = useState(block?.video.sourceId ?? "");
  const [title, setTitle] = useState(block?.title ?? "");
  const [introduction, setIntroduction] = useState(block?.text ?? "");
  const [start, setStart] = useState(formatVideoTime(block?.video.startSeconds ?? 0));
  const [end, setEnd] = useState(block ? formatVideoTime(block.video.endSeconds) : "");
  const [preview, setPreview] = useState<{ mode: "original" | "segment"; videoId: string; title: string; start?: number; end?: number } | null>(null);
  const [alternative, setAlternative] = useState("");
  const [reviewed, setReviewed] = useState(false);
  const [validation, setValidation] = useState("");
  const reviewBlock = replacement ?? block;
  const source = sources.find(item => item.id === sourceId);
  const existingSource = reviewBlock?.video.sourceId === sourceId ? reviewBlock?.video : undefined;
  const duration = source?.playbackAvailable ? source.durationSeconds ?? 0 : 0;
  const videoId = source?.videoId ?? existingSource?.videoId ?? "";
  const startSeconds = readTime(start);
  const endSeconds = readTime(end);
  const validRange = Number.isInteger(startSeconds) && Number.isInteger(endSeconds) && startSeconds >= 0 && endSeconds > startSeconds && endSeconds <= duration;
  const savedRange = !!existingSource && existingSource.startSeconds === startSeconds && existingSource.endSeconds === endSeconds;
  const changedBoundaries = !existingSource || existingSource.startSeconds !== startSeconds || existingSource.endSeconds !== endSeconds || existingSource.videoId !== videoId;
  const changed = !!replacement || changedBoundaries || title.trim() !== block?.title || introduction !== block?.text;
  const pending = block ? changed : !!(sourceId || title || introduction || end);
  const pendingCallback = useRef(onPendingChange);
  useEffect(() => { pendingCallback.current = onPendingChange; }, [onPendingChange]);
  useEffect(() => {
    pendingCallback.current?.(pending);
    return () => pendingCallback.current?.(false);
  }, [pending]);
  const candidate = source?.analysis?.candidates.find(item => item.id === existingSource?.candidateId);
  const contextFlags = candidate?.contextFlags ?? existingSource?.contextFlags;
  const alternatives = source?.analysis?.candidates.filter(item => item.id !== candidate?.id) ?? [];
  const eligibleSources = sources.filter(item => item.playbackAvailable && item.durationSeconds);
  const sourceIsPlayable = source?.playbackAvailable ?? !!existingSource;
  const previewTitle = source?.title || title || "YouTube video preview";

  function changeSource(id: string) {
    const next = sources.find(item => item.id === id);
    setReplacement(null);
    setSourceId(id);
    setStart("0:00");
    setEnd(next?.durationSeconds ? formatVideoTime(Math.min(90, next.durationSeconds)) : "");
    setAlternative("");
    setPreview(null);
    setReviewed(false);
    setValidation("");
  }

  function selectAlternative() {
    const match = alternatives.find(item => item.id === alternative);
    if (!source || !match) return;
    const next = candidateBlock(source, match, block?.id);
    if (!next) return;
    setReplacement(next);
    setTitle(next.title);
    setStart(formatVideoTime(next.video.startSeconds));
    setEnd(formatVideoTime(next.video.endSeconds));
    setAlternative("");
    setReviewed(false);
    setPreview(null);
  }

  function discardChanges() {
    if (!block) return;
    setReplacement(null);
    setSourceId(block.video.sourceId);
    setTitle(block.title);
    setIntroduction(block.text);
    setStart(formatVideoTime(block.video.startSeconds));
    setEnd(formatVideoTime(block.video.endSeconds));
    setAlternative("");
    setPreview(null);
    setReviewed(false);
    setValidation("");
  }

  function save(decision?: VideoReviewDecision) {
    if (!sourceId || !videoId || (!sourceIsPlayable && decision !== "rejected")) {
      setValidation("Choose a source that is available for embedded playback.");
      return;
    }
    if (!validRange && !(decision === "rejected" && savedRange)) {
      setValidation("Enter start and end times inside the verified video duration. The end must follow the start.");
      return;
    }
    if (!title.trim()) {
      setValidation("Enter a display title for the segment.");
      return;
    }
    const reviewStatus = decision ?? (changed ? "pending" : block?.video.reviewStatus ?? "pending");
    onSave({
      id: block?.id ?? crypto.randomUUID(),
      type: "video_segment",
      title: title.trim(),
      text: introduction,
      video: {
        ...(!changedBoundaries && existingSource ? existingSource : {}),
        sourceId, videoId, ...(duration ? { durationSeconds: duration } : {}), startSeconds, endSeconds, reviewStatus,
      },
    }, decision);
    setValidation("");
    setReviewed(false);
  }

  return <div className={styles.editor}>
    <label>Video source<select value={sourceId} disabled={disabled} onChange={event => changeSource(event.target.value)}>
      <option value="">Choose an added video</option>
      {existingSource && !eligibleSources.some(item => item.id === existingSource.sourceId) && <option value={existingSource.sourceId}>{source?.title || `YouTube video ${existingSource.videoId}`}</option>}
      {eligibleSources.map(item => <option key={item.id} value={item.id}>{item.title || `YouTube video ${item.videoId}`}</option>)}
    </select></label>
    {source?.channel && <small className={styles.attribution}>{source.channel} · YouTube</small>}
    {!block && !eligibleSources.length && <p>Add an embeddable video in Video sources before setting a playback range.</p>}
    {videoId && <>
      <div className={styles.actions}>
        <button type="button" disabled={!sourceIsPlayable} aria-pressed={preview?.mode === "original"} onClick={() => setPreview({ mode: "original", videoId, title: previewTitle })}>Preview full video</button>
        <button type="button" disabled={!sourceIsPlayable || (!validRange && !savedRange)} aria-pressed={preview?.mode === "segment" && preview.start === startSeconds && preview.end === endSeconds} onClick={() => setPreview({ mode: "segment", videoId, title: previewTitle, start: startSeconds, end: endSeconds })}>Preview selected range</button>
        {preview && <button type="button" onClick={() => setPreview(null)}>Close preview</button>}
      </div>
      {active && preview && <StudyVideoPlayer videoId={preview.videoId} title={preview.title} startSeconds={preview.start} endSeconds={preview.end} />}
    </>}
    <label>Display title<input value={title} maxLength={200} disabled={disabled} onChange={event => { setTitle(event.target.value); setReviewed(false); }} /></label>
    <label>Introduction<textarea rows={3} value={introduction} maxLength={20_000} disabled={disabled} onChange={event => { setIntroduction(event.target.value); setReviewed(false); }} /></label>
    {block && !duration && <p>Playback range edits and approval require a current video availability check.</p>}
    {duration > 0 && <>
      <div className={styles.timeline} aria-hidden="true">{validRange && <span style={{ insetInlineStart: `${100 * startSeconds / duration}%`, width: `${100 * (endSeconds - startSeconds) / duration}%` }} />}</div>
      <p><strong>{validRange ? `${formatVideoTime(endSeconds - startSeconds)} selected` : "Set a valid range"}</strong> · Full video {formatVideoTime(duration)}</p>
      <div className={styles.rangeInputs}>
        <label>Start time<input value={start} maxLength={12} placeholder="0:00" disabled={disabled} onChange={event => { setStart(event.target.value); setReviewed(false); }} /></label>
        <label>End time<input value={end} maxLength={12} placeholder="1:30" disabled={disabled} onChange={event => { setEnd(event.target.value); setReviewed(false); }} /></label>
        <label>Adjust start<input type="range" min={0} max={Math.max(0, (Number.isFinite(endSeconds) ? Math.min(endSeconds, duration) : duration) - 1)} value={Number.isFinite(startSeconds) ? startSeconds : 0} aria-valuetext={Number.isFinite(startSeconds) ? formatVideoTime(startSeconds) : "Start not set"} disabled={disabled} onChange={event => { setStart(formatVideoTime(event.target.valueAsNumber)); setReviewed(false); }} /></label>
        <label>Adjust end<input type="range" min={Number.isFinite(startSeconds) && startSeconds < duration ? startSeconds + 1 : 1} max={duration} value={Number.isFinite(endSeconds) ? endSeconds : duration} aria-valuetext={Number.isFinite(endSeconds) ? formatVideoTime(endSeconds) : "End not set"} disabled={disabled} onChange={event => { setEnd(formatVideoTime(event.target.valueAsNumber)); setReviewed(false); }} /></label>
      </div>
      <small>Enter seconds, minutes and seconds, or hours, minutes and seconds.</small>
    </>}
    {!changedBoundaries && existingSource && (existingSource.summary || existingSource.rationale || existingSource.scriptureReferences?.length || contextFlags?.length) && <section>
      <h4>Teaching and context</h4>
      {existingSource.summary && <p>{existingSource.summary}</p>}
      {existingSource.rationale && <p>{existingSource.rationale}</p>}
      {candidate?.spokenScriptureReferences.length ? <p><strong>Scripture cited by the speaker</strong> · {candidate.spokenScriptureReferences.join(", ")}</p> : null}
      {candidate?.inferredScriptureReferences.length ? <p><strong>Related Scripture</strong> · {candidate.inferredScriptureReferences.join(", ")}</p> : null}
      {!candidate && existingSource.scriptureReferences?.length ? <p><strong>Related Scripture</strong> · {existingSource.scriptureReferences.join(", ")}</p> : null}
      {contextFlags?.length ? <p className={styles.caution}><strong>Review with care</strong> · {contextFlags.join(" ")}</p> : null}
    </section>}
    {alternatives.length > 0 && <div className={styles.actions}>
      <label>Alternative segment<select value={alternative} disabled={disabled} onChange={event => setAlternative(event.target.value)}>
        <option value="">Choose a suggested range</option>
        {alternatives.map(item => <option key={item.id} value={item.id}>{item.title} · {formatVideoTime(item.startSeconds)}–{formatVideoTime(item.endSeconds)}</option>)}
      </select></label>
      <button type="button" disabled={disabled || !alternative} onClick={selectAlternative}>Use alternative</button>
    </div>}
    {validation && <p role="alert">{validation}</p>}
    {block && <p role="status"><strong>Contributor review</strong> · {changed ? "Changes awaiting save" : block.video.reviewStatus === "approved" ? "Approved" : block.video.reviewStatus === "rejected" ? "Rejected" : "Pending"}</p>}
    {block && !changed && block.video.reviewStatus !== "approved" && <label className={styles.check}>
      <input type="checkbox" checked={reviewed} disabled={disabled || !validRange} onChange={event => setReviewed(event.target.checked)} /> I previewed this range and reviewed its meaning and suitability for this study.
    </label>}
    <div className={styles.actions}>
      {(!block || changed) && <button type="button" className="primary" disabled={disabled} onClick={() => save()}>{block ? "Save changes" : "Add video segment"}</button>}
      {block && changed && <button type="button" disabled={disabled} onClick={discardChanges}>Discard changes</button>}
      {block && !changed && block.video.reviewStatus !== "approved" && <button type="button" className="primary" disabled={disabled || !reviewed || !validRange} onClick={() => save("approved")}>Approve segment</button>}
      {block && !changed && block.video.reviewStatus !== "rejected" && <button type="button" disabled={disabled} onClick={() => save("rejected")}>Reject segment</button>}
      {onClose && <button type="button" disabled={disabled} onClick={onClose}>Cancel</button>}
    </div>
  </div>;
}
