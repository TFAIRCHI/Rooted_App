"use client";

import { useCallback, useMemo, useState } from "react";
import type { Aggregate, WorkspaceData } from "../lib/types";
import { contentPayload, type ContentDraft } from "../lib/content";
import { checkStudyEditorial } from "../lib/study-editorial";
import { ContentEditor, type ContentEditorProps } from "./content-editor";
import { MemberPhonePreview } from "./member-phone-preview";
import { isInactive } from "../lib/study-dates";
import { CreatorIcon } from "./creator-icons";

export function ContentEditorWithPreview({
  data,
  onAggregateChange,
  ...props
}: ContentEditorProps & { data?: WorkspaceData }) {
  const [previewPayload,setPreviewPayload]=useState(props.initial.head?.payload??{});
  const [editorAggregate, setEditorAggregate] = useState(props.initial);
  const [draft, setDraft] = useState<ContentDraft>(() => {
    const payload = props.initial.head?.payload ?? {};
    return {
      title: String(payload.title ?? ""),
      body: String(payload.body ?? ""),
      reflection: String(payload.reflection ?? ""),
      discussionQuestion: String(payload.discussionQuestion ?? ""),
      application: String(payload.application ?? ""),
      outboundPreview: String(payload.outboundPreview ?? ""),
      referencesText: Array.isArray(payload.references)
        ? payload.references.join("\n")
        : "",
    };
  });
  const church =
    data?.church ??
    props.session.churches.find((item) => item.id === props.churchId);
  const updatePreview=useCallback((value:ContentDraft,payload?:Record<string,unknown>)=>{setDraft(value);if(payload)setPreviewPayload(payload);},[]);
  const updateAggregate = useCallback((aggregate: Aggregate) => {
    setEditorAggregate(aggregate);
    onAggregateChange?.(aggregate);
  }, [onAggregateChange]);
  const stage = props.workflowStep ?? 0;
  // A submitted study's head is the revision targeted by the approval workflow.
  const reviewedRevision = props.workflow && stage > 0 &&
    !["draft", "changes_requested"].includes(editorAggregate.status) &&
    editorAggregate.head?.id === editorAggregate.headRevisionId
    ? editorAggregate.head
    : null;
  const warnings = useMemo(
    () => checkStudyEditorial(reviewedRevision?.payload ?? contentPayload(draft, previewPayload)),
    [draft, previewPayload, reviewedRevision],
  );
  const weekStart = new Date(props.slot.localDate + "T12:00:00Z");
  weekStart.setUTCDate(
    weekStart.getUTCDate() - ((weekStart.getUTCDay() + 6) % 7),
  );
  const weekEnd = new Date(weekStart);
  weekEnd.setUTCDate(weekStart.getUTCDate() + 6);
  const dates = data?.slots
    .filter(
      (slot) =>
        !isInactive(slot) &&
        slot.seriesId === props.slot.seriesId &&
        slot.localDate >= weekStart.toISOString().slice(0, 10) &&
        slot.localDate <= weekEnd.toISOString().slice(0, 10),
    )
    .sort(
      (a, b) =>
        a.localDate.localeCompare(b.localDate) ||
        a.localTime.localeCompare(b.localTime),
    ) ?? [props.slot];
  const studyContext = ((!props.workflow || props.workflowStep === 0) && (
          <div className="creator-planning-header">
            <div className="creator-study-meta">
              <div>
                <span>Study week</span>
                <strong>
                  {data?.series.find(
                    (series) => series.id === props.slot.seriesId,
                  )?.title ?? "Your church’s study"}
                </strong>
              </div>
              <span>
                <CreatorIcon name="calendar" />
                {weekStart.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                })}
                –
                {weekEnd.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                })}
              </span>
            </div>
            <nav className="creator-day-tabs" aria-label="Study days">
              {dates.map((slot) => {
                const date = new Date(slot.localDate + "T12:00:00Z");
                return (
                  <a
                    key={slot.id}
                    href={`?church=${encodeURIComponent(props.churchId)}&slot=${encodeURIComponent(slot.id)}&month=${slot.localDate.slice(0, 7)}#selected-date-panel`}
                    aria-current={
                      slot.id === props.slot.id ? "date" : undefined
                    }
                  >
                    <span>
                      {date.toLocaleDateString("en-US", {
                        weekday: "short",
                        timeZone: "UTC",
                      })}
                    </span>
                    <strong>{date.getUTCDate()}</strong>
                    {slot.id === props.slot.id && <i />}
                  </a>
                );
              })}
            </nav>
          </div>
        ));
  return (
    <div className={`content-editor-layout stage-${stage}`}>
      <div className="content-editor-main creator-main">
        <details className="fine" style={{ flexShrink: 0, marginBlockEnd: 12 }}>
          <summary style={{ cursor: "pointer" }}>
            Editorial checks · {warnings.length === 1 ? "1 suggestion" : `${warnings.length} suggestions`}
          </summary>
          <p>
            {reviewedRevision ? `Saved revision ${reviewedRevision.number}.` : "Current editor draft."}{" "}
            Suggestions are optional and intended for human review.
          </p>
          {warnings.length > 0 && (
            <ul aria-label="Editorial suggestions" tabIndex={0} style={{ maxHeight: "30vh", overflow: "auto" }}>
              {warnings.map(warning => (
                <li key={`${warning.code}:${warning.field}`}>
                  <strong>{warning.location}</strong> · {warning.message}
                </li>
              ))}
            </ul>
          )}
        </details>
        <ContentEditor
          {...props}
          studyContext={studyContext}
          onDraftChange={updatePreview}
          onAggregateChange={updateAggregate}
        />
      </div>
      <aside className="studio-context-rail"><MemberPhonePreview
        draft={draft}
        churchName={church?.name ?? "Your church"}
        logoUrl={church?.theme?.logoUrl}
        churchId={props.churchId}
        contentId={props.initial.id}
        localDate={props.slot.localDate}
        existingPayload={previewPayload}
      /></aside>
    </div>
  );
}
