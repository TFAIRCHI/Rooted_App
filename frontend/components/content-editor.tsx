"use client";

import { useState, useEffect, useRef, useCallback, type ReactNode } from "react";
import { api, type Session } from "../lib/api";
import type { Aggregate, Slot, Member } from "../lib/types";
import { statusLabel } from "../lib/types";
import { Badge, Notice } from "./ui";
import { RevisionComments } from "./plan-editor";
import { contentPayload, type ContentDraft } from "../lib/content";

import { canEditStudy } from "../lib/study-permissions";
import { legacyRecoveryKey } from "../lib/drafts";
import { videoPolicySettingsHref } from "../lib/video-sources";
import { StudyComposer } from "./study-composer";
import { StudyAdaptation } from "./study-adaptation";
import { StudyDistribution } from "./study-distribution";
import { ModularStudyBuilder } from "./modular-study-builder";
import { isVideoBlock, VideoSegmentReview, type VideoBlock } from "./video-segment-editor";

import { StudyImages } from "./study-images";
import { DraftStudyPreview } from './draft-study-preview';
import type { ContentPayload } from "../lib/generated/contracts";

const fields = [
  ["title", "Study title", "title"],
  ["body", "Study body", "body"],
  ["reflection", "Reflection", "reflection"],
  ["discussionQuestion", "Discussion question", "question"],
  ["application", "Application", "application"],
  [
    "referencesText",
    "Scripture references & source links · one per line",
    "references",
  ],
  ["outboundPreview", "Message preview", "preview"],
] as const;

function draftFromContent(aggregate: Aggregate): ContentDraft {
  const fieldsDraft = Object.fromEntries(
    fields.map(([field]) => [
      field,
      field === "referencesText"
        ? Array.isArray(aggregate.head?.payload.references)
          ? aggregate.head.payload.references.join("\n")
          : ""
        : String(aggregate.head?.payload[field] ?? ""),
    ]),
  ) as unknown as ContentDraft;
  const reading = aggregate.head?.payload.scriptureReading as { featuredVerse?: number } | undefined;
  return { ...fieldsDraft, ...(aggregate.head?.payload.distribution?{distribution:aggregate.head.payload.distribution as ContentPayload["distribution"]}:{}), ...(aggregate.head?.payload.blocks?{blocks:aggregate.head.payload.blocks as ContentPayload["blocks"]}:{}),...(typeof aggregate.head?.payload.audience==='string'?{audience:aggregate.head.payload.audience}:{}), ...(reading?.featuredVerse ? { featuredVerse: reading.featuredVerse } : {}),...(aggregate.head?.payload.quiz?{quiz:aggregate.head.payload.quiz as ContentPayload["quiz"]}:{}),...(aggregate.head?.payload.matching?{matching:aggregate.head.payload.matching as ContentPayload["matching"]}:{}) };
}

export type ContentEditorProps = {
  initial: Aggregate;
  plan: Aggregate;
  slot: Slot;
  churchId: string;
  session: Session;
  refresh: () => Promise<void>;
  workflow?: boolean;
  onPlan?: () => void;
  studySettings?: ReactNode;
  studyContext?: ReactNode;
  onDraftChange?: (draft: ContentDraft, payload?:Record<string,unknown>) => void;
  onAggregateChange?: (aggregate: Aggregate) => void;
  beforeSubmit?: () => Promise<boolean>;
  workflowStep?: number;
  onWorkflowStepChange?: (step: number) => void;
};
type ReviewData = {
  request: {
    approverId: string;
    approverName?: string;
    revisionId: string;
    status: string;
  } | null;
  approvers: Member[];
};

export function ContentEditor({
  initial,
  plan,
  slot,
  churchId,
  session,
  refresh,
  workflow = false,
  onPlan,
  studySettings,
  studyContext,
  onDraftChange,
  onAggregateChange,
  beforeSubmit,
  workflowStep = 0,
  onWorkflowStepChange,
}: ContentEditorProps) {
  const [toolTab,setToolTab]=useState("blocks");
  const [content, setContent] = useState(initial);

  const [adoptionUndo, setAdoptionUndo] = useState<ContentDraft | null>(null);
  const [draft, setDraft] = useState<ContentDraft>(() =>
    draftFromContent(initial),
  );
  const unreviewedVideoCount = draft.blocks?.filter(block => block.video && block.video.reviewStatus !== "approved").length ?? 0;
  const savedReviewVideos = workflowStep === 1 && Array.isArray(content.head?.payload.blocks)
    ? (content.head.payload.blocks as NonNullable<ContentPayload["blocks"]>).filter(isVideoBlock) : [];
  const pendingVideoEditors = useRef(new Set<string>());
  const [videoEditorPending, setVideoEditorPending] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(
    initial.head ? "Study draft saved to backend" : "No study draft saved yet",
  );
  const [reason, setReason] = useState("");
  const [preview, setPreview] = useState(false);
  const [history, setHistory] = useState(false);
  const [conflict, setConflict] = useState<Aggregate | null>(null);
  const prefix = `/churches/${churchId}/content/${content.id}`;
  const draftRef = useRef(draft);
  const saveRef = useRef<Promise<Aggregate | null> | null>(null);
  const headRef = useRef(content);
  const dirtyRef = useRef(false);
  const conflictRef = useRef(false);
  const mounted = useRef(true);
  const saveAttempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const videoReviewAttempts = useRef(new Map<string, VideoBlock>());
  const [review, setReview] = useState<ReviewData | null>(null);
  const [approverId, setApproverId] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  useEffect(() => {
    onDraftChange?.(draft,content.head?.payload);
  }, [draft, onDraftChange,content.head?.payload]);
  useEffect(() => {
    onAggregateChange?.(content);
  }, [content, onAggregateChange]);
  useEffect(() => {
    if (!workflow) return;
    let active = true;
    api<ReviewData>(prefix + "/review-request")
      .then((result) => {
        if (active) setReview(result.data);
      })
      .catch((failure) => {
        if (active) {
          setReview(null);
          setError(
            failure instanceof Error
              ? failure.message
              : "Approvers could not be loaded. Refresh to try again.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [workflow, prefix, content.version]);
  const eligibleApprovers =
    review?.approvers.filter(
      (member) =>
        member.active !== false &&
        member.userId !== session.user.id &&
        member.capabilities.includes("workspace:read") &&
        member.capabilities.includes("content:approve"),
    ) ?? [];

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    const protect = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, []);
  const capabilities =
    session.churches.find((church) => church.id === churchId)?.capabilities ??
    [];
  const canEdit = canEditStudy(
    capabilities,
    slot,
    session.user.id,
    "content:edit",
  );
  const key = `rooted:draft:${session.user.id}:${churchId}:content:${content.id}`;
  const legacyKey = legacyRecoveryKey(key);
  const [recovery, setRecovery] = useState<{
    draft: ContentDraft;
    baseRevisionId: string | null;
    base?: Record<string, unknown>;
  } | null>(null);
  const [conflictBase, setConflictBase] = useState<Record<
    string,
    unknown
  > | null>(null);
  useEffect(() => {
    if (initial.version <= headRef.current.version) return;
    if (dirtyRef.current || saveRef.current) {
      setConflictBase(headRef.current.head?.payload ?? null);
      conflictRef.current = true;
      setConflict(initial);
    } else {
      headRef.current = initial;
      setContent(initial);
      const next = draftFromContent(initial);
      draftRef.current = next;
      setDraft(next);
      setStatus("Current backend content revision loaded");
    }
  }, [initial]);
  useEffect(() => {
    try {
      const current = localStorage.getItem(key);
      const source = current ? key : legacyKey;
      const local = JSON.parse(
        current ??
          (legacyKey ? localStorage.getItem(legacyKey) : null) ??
          "null",
      );
      if (
        local &&
        typeof local.savedAt === "number" &&
        local.savedAt <= Date.now() &&
        Date.now() - local.savedAt < 86400000 &&
        local.draft &&
        fields.every(([field]) => typeof local.draft[field] === "string")
      ) {
        setRecovery(local);
        if (source !== key) {
          localStorage.setItem(key, JSON.stringify(local));
          if (source) localStorage.removeItem(source);
        }
      } else if (source) localStorage.removeItem(source);
    } catch {
      localStorage.removeItem(key);
      if (legacyKey) localStorage.removeItem(legacyKey);
    }
  }, [key, legacyKey]);
  function edit(field: string, value: string | number | ContentPayload["distribution"] | ContentPayload["blocks"] | ContentPayload["quiz"] | ContentPayload["matching"] | null) {
    const next = { ...draftRef.current, [field]: value };
    draftRef.current = next;
    dirtyRef.current = true;
    setDraft(next);
    setDirty(true);
    setStatus("Saved on this device; not synced");
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          draft: next,
          savedAt: Date.now(),
          baseRevisionId: headRef.current.headRevisionId,
          base: headRef.current.head?.payload,
        }),
      );
    } catch {
      setStatus("Unsaved · device storage unavailable");
    }
  }
  const save = useCallback(async (): Promise<Aggregate | null> => {
    if (saveRef.current) return saveRef.current;
    if (!mounted.current || conflictRef.current) return null;
    if (!dirtyRef.current) return headRef.current;
    const candidate = draftRef.current;
    const base = headRef.current;
    const reviews = (candidate.blocks ?? []).flatMap(block => {
      const reviewed = videoReviewAttempts.current.get(block.id);
      return reviewed === block ? [[block.id, reviewed] as const] : [];
    });
    const body = {
      baseRevisionId: base.headRevisionId,
      planApprovalId: plan.approvalId,
      payload: contentPayload(candidate, base.head?.payload),
      ...(reviews.length ? { videoReviewBlockIds: reviews.map(([id]) => id) } : {}),
    };
    const fingerprint = JSON.stringify({ etag: base.etag, body });
    if (saveAttempt.current?.fingerprint !== fingerprint)
      saveAttempt.current = { fingerprint, key: crypto.randomUUID() };
    setStatus("Saving full-study content…");
    const pending = (async () => {
      try {
        const result = await api<Aggregate>(prefix + "/revisions", {
          method: "POST",
          csrf: session.csrfToken,
          etag: base.etag,
          key: saveAttempt.current?.key,
          body,
        });
        headRef.current = result.data;
        for (const [id, reviewed] of reviews) if (videoReviewAttempts.current.get(id) === reviewed) {
          videoReviewAttempts.current.delete(id);
        }
        saveAttempt.current = null;
        const savedLatest =
          JSON.stringify(candidate) === JSON.stringify(draftRef.current);
        if (savedLatest) dirtyRef.current = false;
        if (mounted.current) {
          setContent(result.data);
          if (savedLatest) {
            if (candidate.blocks?.some(block => block.type === "video_segment") && Array.isArray(result.data.head?.payload.blocks)) {
              const savedDraft = { ...candidate, blocks: result.data.head.payload.blocks as ContentPayload["blocks"] };
              draftRef.current = savedDraft;
              setDraft(savedDraft);
            }
            setDirty(false);
            localStorage.removeItem(key);
            if (legacyKey) localStorage.removeItem(legacyKey);
          }
          setStatus("Full-study content saved to backend");
        }
        return result.data;
      } catch (failure) {
        if (mounted.current) {
          setError(
            failure instanceof Error
              ? failure.message
              : "Content could not be saved.",
          );
          setStatus("Saved on this device; not synced");
          if (
            failure instanceof Error &&
            "status" in failure &&
            [409, 412].includes(Number(failure.status))
          ) {
            conflictRef.current = true;
            setConflictBase(base.head?.payload ?? null);
            try {
              const latest = await api<Aggregate>(prefix);
              if (mounted.current) setConflict(latest.data);
            } catch (lookupFailure) {
              if (mounted.current)
                setError(
                  lookupFailure instanceof Error
                    ? lookupFailure.message
                    : "Latest content revision could not be loaded.",
                );
            }
          }
        }
        return null;
      } finally {
        saveRef.current = null;
      }
    })();
    saveRef.current = pending;
    return pending;
  }, [prefix, session.csrfToken, plan.approvalId, key, legacyKey]);
  useEffect(() => {
    if (!dirty || conflict) return;
    const timer = setTimeout(() => void save(), 900);
    return () => clearTimeout(timer);
  }, [draft, dirty, conflict, save]);
  async function command(action: string, extras: Record<string, unknown> = {}) {
    setBusy(true);
    setError("");
    try {
      if (action === "/submit" && pendingVideoEditors.current.size)
        throw new Error("Save or discard the open video segment edits before submitting this study.");
      if (
        action === "/submit" &&
        workflow &&
        !eligibleApprovers.some((member) => member.userId === approverId)
      )
        throw new Error("Choose an eligible approver before submitting.");
      if (action === "/submit" && beforeSubmit && !(await beforeSubmit()))
        throw new Error("Save the study before submitting it for approval.");
      let current = await save();
      while (
        mounted.current &&
        current &&
        dirtyRef.current &&
        !conflictRef.current
      )
        current = await save();
      if (!mounted.current || !current || conflictRef.current) return;
      const commandBody =
        action === "/submit"
          ? {
              revisionId: current.headRevisionId,
              ...(workflow ? { approverId, note: reviewNote } : {}),
            }
          : action === "/decisions"
            ? {
                revisionId: current.headRevisionId,
                expectedHash: current.head?.hash,
                ...extras,
              }
            : {
                revisionId: current.headRevisionId,
                approvalId: current.approvalId,
                ...extras,
              };
      const result = await api<Aggregate>(prefix + action, {
        method: "POST",
        csrf: session.csrfToken,
        etag: current.etag,
        body: commandBody,
      });
      if (action !== "/schedules") {
        headRef.current = result.data;
        setContent(result.data);
      } else {
        const latest = await api<Aggregate>(prefix);
        headRef.current = latest.data;
        setContent(latest.data);
      }
      setStatus(
        action === "/publish"
          ? "Published snapshot saved to backend"
          : action === "/schedules"
            ? "Publication scheduled on backend"
            : "Full-study workflow updated",
      );
      await refresh();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "The action could not be completed.",
      );
    } finally {
      setBusy(false);
    }
  }
  useEffect(()=>{function prepare(event:Event){const detail=(event as CustomEvent<{studyId?:string;promise:Promise<void>}>).detail;if(detail.studyId&&detail.studyId!==content.id)return;detail.promise=(async()=>{if(detail.studyId&&pendingVideoEditors.current.size)throw new Error('Save or discard the open video segment edits before sending this Co-Writer request.');let saved=await save();while(mounted.current&&saved&&dirtyRef.current&&!conflictRef.current)saved=await save();if(!saved||conflictRef.current)throw new Error('Save or resolve the current study changes before sending a Co-Writer request.');})();}window.addEventListener('rooted:prepare-study',prepare);return()=>window.removeEventListener('rooted:prepare-study',prepare);});
  async function advanceWorkflow() {
    if(!await save())return;
    if (!onWorkflowStepChange) return;
    if (
      workflowStep === 1 &&
      ["draft", "changes_requested"].includes(content.status)
    ) {
      void command("/submit");
      return;
    }
    if (workflowStep === 1 && content.status === "in_review") return;
    onWorkflowStepChange(Math.min(2, workflowStep + 1));
  }
  return (
    <section
      className="content-section"
      data-workflow-step={workflow ? workflowStep : undefined}
    >
      {workflow&&<nav className="studio-stages" aria-label="Study stages"><button type="button" disabled={busy||!!conflict} onClick={async()=>{const saved=await save();if(saved)onPlan?.();}}>1. Plan</button>{['Build','Review','Schedule & publish'].map((label,index)=><button type="button" key={label} aria-current={workflowStep===index?'step':undefined} disabled={busy||!!conflict} onClick={async()=>{const saved=await save();if(saved)onWorkflowStepChange?.(index);}}>{index+2}. {label}</button>)}<span>{slot.localDate} · {slot.localTime} · {statusLabel(content.status)}</span></nav>}
      <div className="panel-heading">
        <div>
          <p className="eyebrow">
            Stage {workflowStep + 2} ·{" "}
            {["Build", "Review & approval", "Schedule & publish"][workflowStep]}
          </p>
          <h2>
            {workflowStep === 0
              ? "Bring the study to life."
              : workflowStep === 1
                ? "Gain approval for the study."
                : "Publish the study."}
          </h2>
        </div>
        <Badge>Study {statusLabel(content.status)}</Badge>
      </div>
      <p className="stage-save-status" role="status">{status}</p>
      <div
        className="creator-editing-area"
        hidden={workflow && workflowStep !== 0}
      >
        <div className="card study-draft-card creator-editor-card">
          <div className="card-top">
            <div>
              <p className="eyebrow">Your selected study day</p>
              <h2>{draft.title || "Shape today’s study"}</h2>
            </div>
            <span className="save-status" role="status" aria-live="polite">
              {status}
            </span>
          </div>
          <p className="muted">
            Shape the scripture, reflection, and next step for this day.
          </p>
          {error && <Notice error>{error}</Notice>}
          {recovery && (
            <Notice>
              <p>
                Locally recovered content · not synced. Expires after 24 hours.
              </p>
              <button
                onClick={() => {
                  if (
                    recovery.baseRevisionId !== headRef.current.headRevisionId
                  ) {
                    conflictRef.current = true;
                    setConflictBase(recovery.base ?? null);
                    setConflict(headRef.current);
                  }
                  draftRef.current = recovery.draft;
                  setDraft(recovery.draft);
                  dirtyRef.current = true;
                  setDirty(true);
                  setRecovery(null);
                }}
              >
                Restore local content
              </button>
              <button
                onClick={() => {
                  localStorage.removeItem(key);
                  setRecovery(null);
                }}
              >
                Keep backend content
              </button>
            </Notice>
          )}
          {conflict && (
            <Notice error>
              <h3>A newer content revision exists.</h3>
              <div className="diff-grid">
                <div>
                  <strong>Base revision</strong>
                  <pre>{JSON.stringify(conflictBase, null, 2)}</pre>
                </div>
                <div>
                  <strong>Your writing</strong>
                  <pre>{JSON.stringify(draft, null, 2)}</pre>
                </div>
                <div>
                  <strong>Latest server revision</strong>
                  <pre>{JSON.stringify(conflict.head?.payload, null, 2)}</pre>
                </div>
              </div>
              <p>
                Edit the fields below to resolve differences, then save a new
                draft.
              </p>
              <button
                onClick={() => {
                  headRef.current = conflict;
                  setContent(conflict);
                  conflictRef.current = false;
                  setConflict(null);
                  dirtyRef.current = true;
                  setDirty(true);
                }}
              >
                Use resolved fields against latest revision
              </button>
            </Notice>
          )}
          <nav className="builder-tools" aria-label="Study builder tools">{['blocks','settings','media'].map(tab=><button type="button" key={tab} aria-pressed={toolTab===tab} onClick={()=>setToolTab(tab)}>{tab==='blocks'?'Study builder':tab==='settings'?'Study settings':'Images & activities'}</button>)}<button type="button" aria-pressed={history} onClick={()=>{setHistory(true);setToolTab("history");}}>Version history</button></nav>
          <div hidden={toolTab!=="blocks"}><ModularStudyBuilder key={content.id} context={studyContext} studyId={content.id} churchId={canEdit ? churchId : undefined} csrf={session.csrfToken} canAnalyzeVideo={capabilities.includes("ai:use")} videoPolicyHref={videoPolicySettingsHref(churchId,capabilities)} videoActive={toolTab==="blocks" && workflowStep===0} draft={draft} disabled={!canEdit || busy} onPendingVideoEdit={(id,pending)=>{
            if(pending)pendingVideoEditors.current.add(id);
            else pendingVideoEditors.current.delete(id);
            if(mounted.current)setVideoEditorPending(pendingVideoEditors.current.size>0);
          }} onChange={(next,reviewedVideo)=>{
            if(reviewedVideo)videoReviewAttempts.current.set(reviewedVideo.id,reviewedVideo);
            for(const [id,reviewed] of videoReviewAttempts.current)if(!next.blocks?.includes(reviewed))videoReviewAttempts.current.delete(id);
            draftRef.current=next;dirtyRef.current=true;setDraft(next);setDirty(true);setStatus("Saved on this device; not synced");
            try{localStorage.setItem(key,JSON.stringify({draft:next,savedAt:Date.now(),baseRevisionId:headRef.current.headRevisionId,base:headRef.current.head?.payload}));}catch{setError("Local recovery is unavailable. Save your draft before leaving.");}
          }} />
          </div><div hidden={toolTab!=="settings"}>{workflowStep===0&&studySettings}<details className="legacy-study-editor"><summary>Full content editor & message preview</summary><StudyComposer
            key={content.id}
            draft={draft}
            edit={edit}
            disabled={!canEdit || busy}
          /></details>
          {canEdit&&session.churches.find(church=>church.id===churchId)?.capabilities.includes("series:manage")&&<StudyAdaptation churchId={churchId} session={session} prepare={async()=>{let current=await save();while(mounted.current&&current&&dirtyRef.current&&!conflictRef.current)current=await save();return mounted.current?current:null;}}/>}
          <StudyDistribution churchId={churchId} value={draft.distribution} disabled={!canEdit||busy} onChange={value=>edit("distribution",value)}/>
          </div><div hidden={toolTab!=="media"}><StudyImages churchId={churchId} content={content} csrf={session.csrfToken} canEdit={canEdit&&!busy} beforeAttach={save} onAttached={current=>{headRef.current=current;setContent(current);setDraft(draftFromContent(current));dirtyRef.current=false;setDirty(false);setStatus("Image attached to a new draft revision");}} />
          {!draft.quiz&&canEdit&&<button type="button" disabled={busy} onClick={()=>edit("quiz",{type:"multiple_choice",prompt:"What does this passage teach?",choices:["First answer","Second answer","Third answer"],correctIndex:0,explanation:"Explain why this answer follows from the passage.",reference:draft.referencesText?.split("\n").map(item=>item.trim()).find(Boolean)??""})}>Add review quiz</button>}
          {draft.quiz&&<section className="reading-preview" aria-label="Review quiz editor"><h3>Review quiz</h3><p>Check the answer and passage before requesting approval. Changes create a new draft revision.</p><label>Question<input value={draft.quiz.prompt} maxLength={500} disabled={!canEdit||busy} onChange={event=>edit("quiz",{...draft.quiz!,prompt:event.target.value})} /></label>{draft.quiz.choices.map((choice,index)=><label key={index}>Choice {index+1}<input value={choice} maxLength={200} disabled={!canEdit||busy} onChange={event=>edit("quiz",{...draft.quiz!,choices:draft.quiz!.choices.map((item,choiceIndex)=>choiceIndex===index?event.target.value:item)})} /></label>)}<label>Correct answer<select value={draft.quiz.correctIndex} disabled={!canEdit||busy} onChange={event=>edit("quiz",{...draft.quiz!,correctIndex:Number(event.target.value)})}>{draft.quiz.choices.map((choice,index)=><option key={index} value={index}>{index+1} · {choice}</option>)}</select></label><label>Explanation<textarea value={draft.quiz.explanation} maxLength={1000} disabled={!canEdit||busy} onChange={event=>edit("quiz",{...draft.quiz!,explanation:event.target.value})} /></label><label>Passage reference<input value={draft.quiz.reference} maxLength={100} disabled={!canEdit||busy} onChange={event=>edit("quiz",{...draft.quiz!,reference:event.target.value})} /></label><button type="button" disabled={!canEdit||busy} onClick={()=>edit("quiz",null)}>Remove quiz</button></section>}
          {!draft.matching&&canEdit&&<button type="button" disabled={busy} onClick={()=>edit("matching",{type:"matching",prompt:"Match each idea to the passage.",pairs:[{left:"First idea",right:"First passage detail"},{left:"Second idea",right:"Second passage detail"},{left:"Third idea",right:"Third passage detail"}],explanation:"Explain how the passage supports these matches.",reference:draft.referencesText?.split("\n").map(item=>item.trim()).find(Boolean)??""})}>Add matching activity</button>}
          {draft.matching&&<section className="reading-preview" aria-label="Matching activity editor"><h3>Matching activity</h3><p>Verify every pair against the passage before requesting approval. Changes create a new draft revision.</p><label>Prompt<input value={draft.matching.prompt} maxLength={500} disabled={!canEdit||busy} onChange={event=>edit("matching",{...draft.matching!,prompt:event.target.value})} /></label>{draft.matching.pairs.map((pair,index)=><div key={index}><label>Term {index+1}<input value={pair.left} maxLength={200} disabled={!canEdit||busy} onChange={event=>edit("matching",{...draft.matching!,pairs:draft.matching!.pairs.map((item,itemIndex)=>itemIndex===index?{...item,left:event.target.value}:item)})} /></label><label>Match {index+1}<input value={pair.right} maxLength={200} disabled={!canEdit||busy} onChange={event=>edit("matching",{...draft.matching!,pairs:draft.matching!.pairs.map((item,itemIndex)=>itemIndex===index?{...item,right:event.target.value}:item)})} /></label></div>)}<label>Explanation<textarea value={draft.matching.explanation} maxLength={1000} disabled={!canEdit||busy} onChange={event=>edit("matching",{...draft.matching!,explanation:event.target.value})} /></label><label>Passage reference<input value={draft.matching.reference} maxLength={100} disabled={!canEdit||busy} onChange={event=>edit("matching",{...draft.matching!,reference:event.target.value})} /></label><button type="button" disabled={!canEdit||busy} onClick={()=>edit("matching",null)}>Remove matching activity</button></section>}
          {(() => {
            const reading = content.head?.payload.scriptureReading as { reference: string; verses: { number: number; text: string }[] } | undefined;
            if (!reading?.verses?.length) return null;
            return <section className="reading-preview" aria-label="Verified KJV reading">
              <h3>Verified KJV reading · {reading.reference}</h3>
              <p>The complete passage appears in the published study. Choose one verse for the reader’s side quote.</p>
              <label>Featured verse <select disabled={!canEdit || busy} value={draft.featuredVerse ?? reading.verses[0]?.number} onChange={event => edit("featuredVerse", Number(event.target.value))}>
                {reading.verses.map(verse => <option key={verse.number} value={verse.number}>{verse.number} · {verse.text}</option>)}
              </select></label>
            </section>;
          })()}
          </div><div className="footer-actions">
            <button onClick={() => setPreview(!preview)}>
              {preview ? "Close reading preview" : "Preview reading"}
            </button>
            <div className="actions">
              <button onClick={() => void save()} disabled={!dirty || busy}>
                Save content
              </button>
              {!workflow && (
                <button
                  data-testid="content-submit"
                  className="primary"
                  disabled={
                    !canEdit ||
                    busy ||
                    content.status === "in_review" ||
                    videoEditorPending ||
                    unreviewedVideoCount > 0 ||
                    !!conflict
                  }
                  onClick={() => void command("/submit")}
                >
                  Submit full study for review
                </button>
              )}
            </div>
          </div>
          {!workflow && (videoEditorPending || unreviewedVideoCount > 0) && <p role="status">{videoEditorPending ? "Save or discard the open video segment edits before submitting this study." : "Review or remove every video segment that needs approval before submitting this study."}</p>}
          <div className="actions">
            <button
              className="text-button"
              onClick={() => setHistory(!history)}
            >
              Content revisions & comments
            </button>
            {!workflow && (
              <button
                className="text-button"
                onClick={() => window.dispatchEvent(new CustomEvent('rooted:plan-studies',{detail:{selectedStudyId:content.id}}))}
              >
                Ask AI for full-study assistance
              </button>
            )}
            {adoptionUndo && (
              <button
                className="text-button"
                onClick={() => {
                  draftRef.current = adoptionUndo;
                  setDraft(adoptionUndo);
                  dirtyRef.current = true;
                  setDirty(true);
                  try {
                    localStorage.setItem(
                      key,
                      JSON.stringify({
                        draft: adoptionUndo,
                        savedAt: Date.now(),
                        baseRevisionId: headRef.current.headRevisionId,
                        base: headRef.current.head?.payload,
                      }),
                    );
                  } catch {
                    setStatus("Unsaved · device storage unavailable");
                  }
                  setAdoptionUndo(null);
                }}
              >
                Undo last content AI adoption as a new draft
              </button>
            )}
          </div>
          {preview && (
            <section className="reading-preview" aria-label="Published reader draft preview">
              <p>Unpublished staff preview · published reader layout</p>
              <DraftStudyPreview draft={draft} existingPayload={content.head?.payload} churchId={churchId} contentId={content.id} localDate={slot.localDate} churchName={session.churches.find(church=>church.id===churchId)?.name??'Your church'} logoUrl={session.churches.find(church=>church.id===churchId)?.theme?.logoUrl} />
            </section>
          )}
        </div>
      </div>
      {workflow && (
        <section
          hidden={workflowStep !== 1}
          className="card review-assignment"
          aria-labelledby="study-approval-heading"
        >
          <p className="eyebrow">Step 2 · Gain Approval</p>
          <h2 id="study-approval-heading">One final study approval</h2>
          {savedReviewVideos.length > 0 && <section aria-label="Video segments in this revision">
            <h3>Video segments in this revision</h3>
            {savedReviewVideos.map(block => <VideoSegmentReview key={block.id} block={block} />)}
          </section>}
          {review?.request && (
            <p className="muted">
              {review.request.status === "pending"
                ? `Waiting for ${review.request.approverName ?? "the selected approver"}.`
                : `Review: ${statusLabel(review.request.status)}`}
            </p>
          )}
          {["draft", "changes_requested"].includes(content.status) ? (
            <>
              <p>
                Save your completed study and choose another active contributor
                with approval permission.
              </p>
              {(videoEditorPending || unreviewedVideoCount > 0) && <div role="status">
                <p>{videoEditorPending ? "Save or discard the open video segment edits in Build before submitting this study." : "Review or remove every video segment that needs approval in Build before submitting this study."}</p>
                <button type="button" disabled={busy} onClick={() => {
                  setToolTab("blocks");
                  onWorkflowStepChange?.(0);
                }}>Review video segments in Build</button>
              </div>}
              <fieldset disabled={!canEdit || busy}>
                <label htmlFor="study-approver">Approver</label>
                <select
                  id="study-approver"
                  value={approverId}
                  onChange={(event) => setApproverId(event.target.value)}
                >
                  <option value="">Select an approver</option>
                  {eligibleApprovers.map((member) => (
                    <option key={member.userId} value={member.userId}>
                      {member.displayName}
                    </option>
                  ))}
                </select>
                <label htmlFor="study-review-note">
                  Note for approver (optional)
                </label>
                <textarea
                  id="study-review-note"
                  value={reviewNote}
                  maxLength={10000}
                  onChange={(event) => setReviewNote(event.target.value)}
                />
              </fieldset>
              {review && !eligibleApprovers.length && (
                <p className="fine">
                  No eligible approver is available. Ask an administrator to
                  invite another contributor with study approval permission.
                </p>
              )}
              <button
                data-testid="content-submit"
                className="primary"
                disabled={
                  !canEdit ||
                  busy ||
                  !!conflict ||
                  videoEditorPending ||
                  unreviewedVideoCount > 0 ||
                  !eligibleApprovers.some(
                    (member) => member.userId === approverId,
                  )
                }
                onClick={() => void command("/submit")}
              >
                {busy ? "Submitting…" : "Submit study for approval"}
              </button>
              <p className="fine">
                Pending saves finish before the latest exact revision is
                submitted.
              </p>
            </>
          ) : (
            <p>
              {content.status === "in_review"
                ? "The assigned approver reviews this exact saved revision."
                : "Final study approval is complete."}
            </p>
          )}
        </section>
      )}
      {workflow && workflowStep === 1 && content.status === "in_review" && (
        <section className="card review-panel">
          <p className="eyebrow">Final study review</p>
          <h2>Approve the words members will read.</h2>
          <p>
            Content revision {content.head?.number} ·{" "}
            <code>{content.head?.hash}</code>
          </p>
          <label htmlFor="content-reason">
            Review notes / reason for changes
          </label>
          <textarea
            id="content-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
          <div className="actions">
            <button
              disabled={
                busy ||
                !reason.trim() ||
                !capabilities.includes("content:approve") ||
                (workflow && review?.request?.approverId !== session.user.id)
              }
              onClick={() =>
                void command("/decisions", {
                  decision: "request_changes",
                  reason,
                })
              }
            >
              Request content changes
            </button>
            <button
              data-testid="content-approve"
              className="primary"
              disabled={
                busy ||
                !capabilities.includes("content:approve") ||
                (workflow && review?.request?.approverId !== session.user.id)
              }
              onClick={() =>
                void command("/decisions", { decision: "approve", reason })
              }
            >
              Approve full-study revision {content.head?.number}
            </button>
          </div>
        </section>
      )}
      <section
        hidden={workflow && workflowStep !== 2}
        className="card publish-study-card"
        aria-labelledby="study-publish-heading"
      >
        <p className="eyebrow">Step 3 · Publish Study</p>
        <h2 id="study-publish-heading">Share with your church.</h2>
        {workflowStep===2&&<><p>Changing recipients or delivery details creates a draft that needs fresh approval.</p><StudyDistribution churchId={churchId} value={draft.distribution} disabled={!canEdit||busy} onChange={value=>edit("distribution",value)}/>{studySettings}</>}
        {["approved", "scheduled", "published"].includes(content.status) ? (
          <>
            <p>
              {content.status === "published"
                ? "Published study. Its exact historical snapshot is retained."
                : content.status === "scheduled"
                  ? `Delivery scheduled for ${slot.localDate} · ${slot.localTime} · ${slot.timeZone}.`
                  : `Approved revision ${content.head?.number}. Publish now or schedule delivery.`}
            </p>
            <div className="actions">
              {content.status === "approved" && (
                <button
                  disabled={
                    busy || !capabilities.includes("publication:schedule")
                  }
                  onClick={() =>
                    void command("/schedules", {
                      localDate: slot.localDate,
                      localTime: slot.localTime,
                      timeZone: slot.timeZone,
                      destinationId: "web",
                    })
                  }
                >
                  Schedule {slot.localDate} · {slot.localTime}
                </button>
              )}
              {content.status !== "published" && (
                <>
                  <button
                    data-testid="publish-study"
                    className="primary"
                    disabled={
                      busy || !capabilities.includes("publication:schedule")
                    }
                    onClick={() => void command("/publish")}
                  >
                    Publish approved study now
                  </button>
                  <button
                    disabled={
                      busy || !capabilities.includes("publication:schedule")
                    }
                    onClick={() => void command("/publish-once")}
                  >
                    Deliver once published
                  </button>
                </>
              )}
            </div>
            {!capabilities.includes("publication:schedule") && content.status !== "published" && (
              <p role="status">Your account does not currently have publishing permission. Ask your church administrator to update your contributor access, then refresh this page.</p>
            )}
            {content.livePublicationId && (
              <a
                className="button"
                href={`/c/${session.churches.find((church) => church.id === churchId)?.slug}/studies/${content.livePublicationId}`}
              >
                Read published study →
              </a>
            )}
          </>
        ) : (
          <p className="muted">
            Publication unlocks after final study approval. A past delivery date
            never blocks approval or an authorized Publish now action.
          </p>
        )}
      </section>
      {history && (!workflow||workflowStep===0) && (
        <RevisionComments
          prefix={prefix}
          aggregate={content}
          session={session}
        />
      )}
      {workflow && onWorkflowStepChange && (
        <div
          className="workflow-navigation"
          aria-label="Study workflow navigation"
        >
          {workflowStep > 0 && (
            <button
              type="button"
              onClick={() => onWorkflowStepChange(workflowStep - 1)}
            >
              Back
            </button>
          )}
          {workflowStep < 2 && (
            <button
              type="button"
              className="primary"
              disabled={
                busy ||
                (workflowStep === 1 &&
                  (content.status === "in_review" ||
                    (["draft", "changes_requested"].includes(content.status) &&
                      (videoEditorPending || unreviewedVideoCount > 0 || !eligibleApprovers.some(
                        (member) => member.userId === approverId,
                      )))))
              }
              onClick={advanceWorkflow}
            >
              {workflowStep === 0
                ? "Next: Gain Approval"
                : content.status === "in_review"
                  ? "Awaiting Approval"
                  : content.status === "approved"
                    ? "Next: Publish Study"
                    : "Submit for Approval"}
            </button>
          )}
          {workflowStep === 2 && (
            <button type="button" disabled>
              End of workflow
            </button>
          )}
        </div>
      )}
    </section>
  );
}
