"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import type { ContentDraft } from "../lib/content";
import { StudyText } from "./study-text";
import { DraftStudyPreview } from './draft-study-preview';
import { memoryVerseReferences } from '../../backend/contracts/study-memory-verses';

type PreviewMode = "member" | "message";

export function MemberPhonePreview({ draft, churchName, logoUrl,churchId,contentId,localDate,existingPayload,compact=false }: { draft: ContentDraft; churchName: string; logoUrl?: string | null;churchId?:string;contentId?:string;localDate?:string;existingPayload?:Record<string,unknown>;compact?:boolean }) {
  const [mode, setMode] = useState<PreviewMode>("member");
  const [expanded, setExpanded] = useState(true);
  const previewId = useId();
  const memberTab = useRef<HTMLButtonElement>(null); const messageTab = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (window.matchMedia?.("(max-width:760px)").matches) setExpanded(false); }, []);
  function switchTab(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? "member" : event.key === "End" ? "message" : mode === "member" ? "message" : "member";
    setMode(next); (next === "member" ? memberTab : messageTab).current?.focus();
  }
  const title = draft.title || "Your study title";
  const message = draft.outboundPreview || `${title} · Read this week's study with ${churchName}.`;
  const usesStudyReader = draft.blocks?.some(block => block.type === "video_segment" && block.video) || memoryVerseReferences(draft).length>0;

  return <aside className="live-preview-panel" aria-label="Live member preview">
    <div className="live-preview-heading"><div><p className="eyebrow">Live preview</p><h2>See the member view</h2></div><span className="preview-draft-status">Draft only</span></div>
    <button className="text-button" aria-expanded={expanded} aria-controls={previewId} onClick={() => setExpanded(!expanded)}>{expanded ? "Hide phone preview" : "Show phone preview"}</button>
    <div id={previewId} hidden={!expanded}>
    <div className="preview-tabs" role="tablist" aria-label="Preview type">
      <button ref={memberTab} id={`${previewId}-member-tab`} aria-controls={`${previewId}-panel`} role="tab" tabIndex={mode === "member" ? 0 : -1} aria-selected={mode === "member"} className={mode === "member" ? "active" : ""} onKeyDown={switchTab} onClick={() => setMode("member")}>Member view</button>
      <button ref={messageTab} id={`${previewId}-message-tab`} aria-controls={`${previewId}-panel`} role="tab" tabIndex={mode === "message" ? 0 : -1} aria-selected={mode === "message"} className={mode === "message" ? "active" : ""} onKeyDown={switchTab} onClick={() => setMode("message")}>Message view</button>
    </div>
    {compact&&mode==='member'?<article className="compact-member-preview" role="tabpanel" id={`${previewId}-panel`} aria-labelledby={`${previewId}-member-tab`}>{expanded && (usesStudyReader ? <DraftStudyPreview draft={draft} churchName={churchName} logoUrl={logoUrl} churchId={churchId} contentId={contentId} localDate={localDate} existingPayload={existingPayload} /> : <><p className="eyebrow">{churchName} · {localDate}</p><h3>{title}</h3><p>{draft.referencesText}</p><StudyText text={draft.body}/><h4>Discussion</h4><StudyText text={draft.discussionQuestion}/><h4>Reflection</h4><StudyText text={draft.reflection}/><h4>Application</h4><StudyText text={draft.application}/></>)}</article>:<div id={`${previewId}-panel`} role="tabpanel" aria-labelledby={`${previewId}-${mode}-tab`} tabIndex={0} className="iphone-frame" style={{ position: "relative" }}>
      <div className="iphone-speaker" aria-hidden="true" />
      <div className="iphone-screen">
        <div className="iphone-status-bar"><span>9:41</span><span aria-hidden="true">● ● ▰</span></div>
        {mode === "member" ? <div className="iphone-reader"><DraftStudyPreview draft={draft} churchName={churchName} logoUrl={logoUrl} churchId={churchId} contentId={contentId} localDate={localDate} existingPayload={existingPayload} /></div> : <div className="iphone-message"><small>SMS preview</small><div className="iphone-message-bubble">{message}</div><span>Rooted link will be added when published.</span></div>}
        <div className="iphone-home-indicator" aria-hidden="true" />
      </div>
    </div>
    }<p className="fine live-preview-note">Previewing your draft. It is not published or sent.</p>
    </div>
  </aside>;
}
