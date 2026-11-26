"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api, type Session } from "../lib/api";
import type { Aggregate, Slot, WorkspaceData } from "../lib/types";
import { Notice } from "./ui";
import { ContentEditorWithPreview } from "./content-editor-with-preview";
import { canEditStudy } from "../lib/study-permissions";

export function UnifiedPlanEditor({
  slot,
  initialPlan,
  initialContent,
  data,
  session,
  refresh,
  onPlan,
  settings,
}: {
  slot: Slot;
  initialPlan: Aggregate;
  initialContent?: Aggregate;
  data: WorkspaceData;
  session: Session;
  refresh: () => Promise<void>;
  onPlan?: () => void;
  settings?: ReactNode;
}) {
  const [content, setContent] = useState(initialContent);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const capabilities =
    session.churches.find((church) => church.id === data.church.id)
      ?.capabilities ?? [];
  const canCreate = canEditStudy(
    capabilities,
    slot,
    session.user.id,
    "content:edit",
  );
  const currentContent =
    initialContent && (!content || initialContent.version > content.version)
      ? initialContent
      : content;
  const [workflowStep, setWorkflowStep] = useState(0);
  useEffect(()=>{function restore(){const value=new URLSearchParams(window.location.search).get('stage');setWorkflowStep(value==='review'?1:value==='publish'?2:0);}restore();window.addEventListener('popstate',restore);return()=>window.removeEventListener('popstate',restore);},[]);
  async function navigate(next:number|null){setError('');try{const gate={studyId:currentContent?.id,promise:Promise.resolve()};window.dispatchEvent(new CustomEvent('rooted:prepare-study',{detail:gate}));await gate.promise;if(next===null)onPlan?.();else changeStep(next);}catch(failure){setError(failure instanceof Error?failure.message:'Save this study before changing stages.');}}
  function changeStep(next:number){setWorkflowStep(next);const url=new URL(window.location.href);url.searchParams.set('stage',['build','review','publish'][next]);window.history.pushState(null,'',url);}
  const beforeSubmit = useCallback(async () => {
    return true;
  }, []);
  async function createStudy() {
    setBusy(true);
    setError("");
    try {
      const plan = initialPlan;
      if (!plan)
        throw new Error(
          "The study plan is unavailable. Refresh and try again.",
        );
      const result = await api<Aggregate>(
        `/churches/${data.church.id}/plans/${plan.id}/content`,
        {
          method: "POST",
          csrf: session.csrfToken,
          etag: plan.etag,
          body: { mode: "manual" },
        },
      );
      setContent(result.data);
      await refresh();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Study draft could not be created.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="unified-study-workflow">
      <header className="studio-page-heading"><div><p className="eyebrow">Study Studio / {slot.localDate}</p><h1>{String(currentContent?.head?.payload.title||'Write for your church.')}</h1></div><button type="button" onClick={()=>window.dispatchEvent(new CustomEvent('rooted:plan-studies',{detail:{selectedStudyId:currentContent?.id}}))}>Ask Study Co-Writer</button></header>
      <nav className="studio-stages" aria-label="Study stages"><button type="button" onClick={()=>void navigate(null)}>1. Plan</button>{['Build','Review','Schedule & publish'].map((label,index)=><button key={label} type="button" aria-current={workflowStep===index?'step':undefined} disabled={!currentContent&&index>0} onClick={()=>void navigate(index)}>{index+2}. {label}</button>)}<span>{slot.localDate} · {slot.localTime} · {currentContent?.status??'Not started'}</span></nav>
      {error && <Notice error>{error}</Notice>}
      {currentContent ? (
        <ContentEditorWithPreview
          initial={currentContent}
          plan={initialPlan}
          slot={slot}
          data={data}
          churchId={data.church.id}
          session={session}
          refresh={refresh}
          workflow
          workflowStep={workflowStep}
          onWorkflowStepChange={changeStep}
          onPlan={onPlan}
          studySettings={settings}
          beforeSubmit={beforeSubmit}
          onAggregateChange={setContent}
        />
      ) : (
        <section className="card unified-create-study">
          <button type="button" onClick={onPlan}>← Plan · Choose another date</button><p className="eyebrow">Build · {slot.localDate}</p>
          <h2>Write for your church.</h2>
          <p>
            Begin with the study members will read. The finished study receives
            one final approval before publication.
          </p>
          <button
            className="primary"
            onClick={() => void createStudy()}
            disabled={busy || !canCreate}
          >
            {busy ? "Creating…" : "Create study draft"}
          </button>
          {settings}
          {!canCreate && (
            <p className="fine">
              A contributor with study editing permission can start writing.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
