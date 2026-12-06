"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { CowriterMenu } from "./cowriter-menu";
import { createPortal } from "react-dom";
import { api, ApiError, type Session } from "../lib/api";
import type { Aggregate, WorkspaceData } from "../lib/types";
import type { WorkflowPlan, WorkflowSummary } from "../../backend/contracts/study-workflow";
import { CreatorIcon } from "./creator-icons";
import { CowriterManagerStatus } from "./cowriter-manager-status";
import { useVideoSources, videoPolicySettingsHref } from "../lib/video-sources";
import { VideoSourcePanel } from "./video-source-panel";
const activeStates = new Set(["plan_queued", "planning", "queued", "generating"]);
type RunList = { items: { id: string; state: string; theme: string | null; created_at:string }[]; configured: boolean };
type LibrarySource = { id: string; reviewed: boolean; payload: { spans?: { text: string }[] } };
type VideoProposal = { description: string };
type StudyEdit = { changes: {placement: string; title: string; text: string}[] };
type VideoTurn = { studyId: string; task: string; text: string; requestId: string; etag: string; proposal?: VideoProposal; studyEdit?: StudyEdit };
const weekday = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "UTC" });

function requestedVideoStudyDay(message: string) {
  const iso = /\b(\d{4}-\d{2}-\d{2})\b/.exec(message)?.[1];
  if (iso) return iso;
  return /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)(?:['’]s)?\s+(?:Bible\s+)?study\b/i.exec(message)?.[1].toLowerCase();
}
export function GuidedStudyCowriter({ data, session }: { data: WorkspaceData; session: Session }) {
  const [previousStudyConversations,setPreviousStudyConversations]=useState<{id:string;title:string}[]>([]),[earlierConversation,setEarlierConversation]=useState<{id:string;messages:{role:string;content:string}[];sourceText?:string;sourceConfirmed?:boolean}|null>(null);

  const [restored,setRestored]=useState(false);
  const [blockContext,setBlockContext]=useState<{studyId:string;id:string;type:string;title:string;text:string;audience:string}|null>(null);
  const [blockAction,setBlockAction]=useState<string|null>(null),[sectionNotice,setSectionNotice]=useState("");
  const [mounted, setMounted] = useState(false), [open, setOpen] = useState(false), [expanded, setExpanded] = useState(false);
  const [run, setRun] = useState<WorkflowSummary | null>(null), [plan, setPlan] = useState<WorkflowPlan | null>(null);
  const [list, setList] = useState<RunList>({ items: [], configured: false }), [selected, setSelected] = useState("");
  const [seriesId, setSeriesId] = useState("new"), [localTime, setLocalTime] = useState("08:00");
  const [task, setTask] = useState("");
  const [selectedStudyId,setSelectedStudyId]=useState("");
  const [existingStudyId, setExistingStudyId] = useState("");
  const [choosingEditStudy, setChoosingEditStudy] = useState(false);
  const [videoSourcesOpen, setVideoSourcesOpen] = useState(false);
  const [videoSelections, setVideoSelections] = useState<Record<string, string[]>>({});
  const [videoTurns, setVideoTurns] = useState<VideoTurn[]>([]);
  const videoConversations = useRef(new Map<string, string>());
  const [sourceText, setSourceText] = useState(""), [filename, setFilename] = useState(""), [reviewed, setReviewed] = useState(false);
  const [sources, setSources] = useState<LibrarySource[]>([]), [libraryId, setLibraryId] = useState("");
  const [reply, setReply] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [imageAltText,setImageAltText]=useState<Record<string,string>>({});
  const [imageAdjustment,setImageAdjustment]=useState<Record<string,string>>({});
  const [reviewApprovers,setReviewApprovers]=useState<{userId:string;displayName:string}[]>([]),[reviewApproverId,setReviewApproverId]=useState(""),[reviewNote,setReviewNote]=useState("");
  const [eraseConfirm, setEraseConfirm] = useState(false), [reviewConversationSource,setReviewConversationSource]=useState(false);
  const [menuOpen, setMenuOpen] = useState(false), [showConversation, setShowConversation] = useState(false), [dragging, setDragging] = useState(false);
  const [attachment, setAttachment] = useState<{name:string;status:"ready"|"success"|"failure";detail:string}|null>(null);
  const chat = useRef<HTMLDivElement>(null), composer = useRef<HTMLTextAreaElement>(null), followLatest = useRef(true);
  const videoPanel = useRef<HTMLDivElement>(null);
  const id = useId(), launcher = useRef<HTMLButtonElement>(null), closeButton = useRef<HTMLButtonElement>(null);
  const alive = useRef(true), sending = useRef(false), file = useRef<HTMLInputElement>(null), attempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const scopeKey = `rooted:workflow:${session.user.id}:${data.church.id}`, prefix = `/churches/${data.church.id}/study-workflows`;
  const caps = session.churches.find(church => church.id === data.church.id)?.capabilities ?? [];
  const allowed = ["ai:use", "series:manage", "plans:edit", "content:edit"].every(cap => caps.includes(cap));
  const videoScope = selectedStudyId || existingStudyId;
  const videoSources = useVideoSources(data.church.id, videoScope || undefined, open && allowed);
  const videoSelectionKey = videoScope || "workspace";
  const selectedVideoIds = videoSelections[videoSelectionKey] ?? run?.videoSourceIds ?? (videoScope ? videoSources.items.slice(0, 5).map(source => source.id) : []);
  const attachedVideoIds = videoSources.items.filter(source => selectedVideoIds.includes(source.id)).map(source => source.id).slice(0, 5);
  const processingVideo = videoSources.items.some(source => ["validating", "queued", "analyzing"].includes(source.status));
  const waitingPrimaryVideo = videoSources.items.some(source => source.role === "primary" && !source.analysis && attachedVideoIds.includes(source.id));
  const displayedVideoTurns = videoTurns.filter(turn => turn.studyId === videoScope);
  const restoredScope=useRef("");
  const uiKey=`rooted:assistant-ui:${session.user.id}:${data.church.id}`;
  useEffect(()=>{if(restoredScope.current===scopeKey)return;restoredScope.current=scopeKey;try{const saved=JSON.parse(sessionStorage.getItem(uiKey)??'null');if(saved){setTask(saved.task??'');setReply(saved.reply??'');setOpen(!!saved.open);setExistingStudyId(saved.existingStudyId??'');if(saved.videoSelections&&typeof saved.videoSelections==="object")setVideoSelections(Object.fromEntries(Object.entries(saved.videoSelections).filter(([,value])=>Array.isArray(value)&&value.every(id=>typeof id==="string"))) as Record<string,string[]>);}const previous=localStorage.getItem(scopeKey);if(previous){setSelected(previous);setShowConversation(true);}}catch{/* Server conversations remain available. */}setRestored(true);},[scopeKey,uiKey]);
  useEffect(()=>{if(!restored)return;try{sessionStorage.setItem(uiKey,JSON.stringify({task,reply,open,existingStudyId,videoSelections}));}catch{/* Conversation content remains on the server. */}},[restored,uiKey,task,reply,open,existingStudyId,videoSelections]);
  useEffect(()=>{const params=new URLSearchParams(window.location.search);const current=data.content.find(item=>item.slotId===params.get('slot'));if(params.get('cowriter')==='1'&&current){setOpen(true);setSelectedStudyId(current.id);setExistingStudyId(current.id);try{const key=`rooted:cowriter-draft:${data.church.id}:${current.slotId}`;const text=sessionStorage.getItem(key);if(text){setTask(text);setRun(null);setSelected('');localStorage.removeItem(scopeKey);setShowConversation(false);sessionStorage.removeItem(key);}}catch{/* Optional handoff. */}}},[data.church.id,data.content]);

  useEffect(()=>{setEarlierConversation(null);setPreviousStudyConversations([]);if(!open||!existingStudyId)return;let current=true;api<{items:{id:string;title:string}[]}>(`/churches/${data.church.id}/content/${existingStudyId}/cowriter/conversations`).then(({data})=>{if(current)setPreviousStudyConversations(data.items??[]);}).catch(failure=>{if(current)setError(failure instanceof Error?failure.message:'Earlier study conversations could not be loaded.');});return()=>{current=false;};},[open,existingStudyId,data.church.id]);
  useEffect(() => { alive.current = true; setMounted(true); return () => { alive.current = false; }; }, []);
  const remember = useCallback((value: string) => { setSelected(value); try { if (value) localStorage.setItem(scopeKey, value); else localStorage.removeItem(scopeKey); } catch { /* Server state still persists. */ } }, [scopeKey]);
  const accept = useCallback((value: WorkflowSummary) => { if (!alive.current) return; setRun(value); setSeriesId(value.seriesId??"new"); remember(value.id); setPlan(structuredClone(value.plan)); }, [remember]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const workflow = params.get("workflow");
    if (params.get("cowriterLegacy") === "1" && workflow && /^[\da-f-]{36}$/i.test(workflow)) {
      remember(workflow);
      setShowConversation(true);
      setOpen(true);
    }
  }, [remember]);
  useEffect(()=>{function context(event:Event){const detail=(event as CustomEvent).detail;setBlockContext(detail);setBlockAction(null);setSelectedStudyId(detail.studyId);setExistingStudyId(detail.studyId);setOpen(true);setSectionNotice('');if(!run?.mapping.some(day=>day.contentId===detail.studyId)){setRun(null);remember('');setShowConversation(false);}requestAnimationFrame(()=>composer.current?.focus());}window.addEventListener('rooted:block-context',context);return()=>window.removeEventListener('rooted:block-context',context);},[run,remember]);
  useEffect(() => {
    function launch(event:Event) {
      const detail=(event as CustomEvent<{task?:string;selectedStudyId?:string;workflow?:WorkflowSummary}>).detail;
      if(!detail?.workflow&&!detail?.task&&(!detail?.selectedStudyId||detail.selectedStudyId===existingStudyId)){setOpen(true);setMenuOpen(false);return;}
      setRun(null);setPlan(null);remember("");setShowConversation(false);setMenuOpen(false);setError("");
      if(detail?.workflow){accept(detail.workflow);setShowConversation(true);setTask("");setSelectedStudyId("");}
      else{setTask(detail?.task??"");setSelectedStudyId(detail?.selectedStudyId??"");setExistingStudyId(detail?.selectedStudyId??"");}
      setOpen(true);
    }
    window.addEventListener("rooted:plan-studies", launch);
    return () => window.removeEventListener("rooted:plan-studies", launch);
  }, [accept,existingStudyId,remember]);
  useEffect(() => {
    if (!open || !allowed) return;
    let current = true; closeButton.current?.focus();
    api<RunList>(prefix).then(result => { if (current) setList(result.data); }).catch(failure => { if (current) setError(failure instanceof Error ? failure.message : "Cannot load workflows."); });
    api<{ items: LibrarySource[] }>(`/churches/${data.church.id}/providers/sources`).then(result => { if (current) setSources(result.data.items.filter(source => source.reviewed)); }).catch(() => {});
    function escape(event: KeyboardEvent) { if (event.key === "Escape") { setOpen(false); launcher.current?.focus(); } }
    document.addEventListener("keydown", escape);
    return () => { current = false; document.removeEventListener("keydown", escape); };
  }, [open, allowed, prefix, data.church.id]);
  useEffect(() => {
    if (!open || !selected || !allowed) return;
    let current = true;
    async function poll() {
      try {
        const result = await api<WorkflowSummary>(prefix + "/" + selected);
        if (!current || !alive.current) return;
        // Never overwrite unsaved direction edits during a status poll.
        setRun(previous => { if (previous?.id !== result.data.id || previous.version !== result.data.version) { setPlan(structuredClone(result.data.plan)); setSeriesId(result.data.seriesId??"new"); } return result.data; });
      } catch (failure) { if (current) setError(failure instanceof Error ? failure.message : "Cannot resume workflow."); }
    }
    void poll(); const timer = window.setInterval(() => { void poll(); }, 1500);
    return () => { current = false; window.clearInterval(timer); };
  }, [open, selected, allowed, prefix]);
  useEffect(() => {
    if(open&&showConversation&&followLatest.current)chat.current?.scrollTo({top:chat.current.scrollHeight,behavior:"auto"});
  },[open,showConversation,run?.id,run?.version,run?.messages.length]);
  useEffect(() => {
    if (open && displayedVideoTurns.length && followLatest.current && chat.current) chat.current.scrollTop = chat.current.scrollHeight;
  }, [open, displayedVideoTurns.length]);
  useEffect(() => {
    if (open && videoSourcesOpen) videoPanel.current?.scrollIntoView?.({ block: "nearest" });
  }, [open, videoSourcesOpen]);
  useEffect(()=>{setReviewConversationSource(false);},[run?.sourceHash]);
  const reviewTarget=run?.managerPlan?.tasks.find(step=>step.action==="request_review"&&step.targetId&&!run.managerLedger?.completed.includes(step.id))?.targetId;
  useEffect(()=>{
    if(!open||!reviewTarget)return;
    let current=true;
    api<{approvers:{userId:string;displayName:string}[]}>(`/churches/${data.church.id}/content/${reviewTarget}/review-request`).then(result=>{if(current)setReviewApprovers(result.data.approvers.filter(item=>item.userId!==session.user.id));}).catch(()=>{if(current)setReviewApprovers([]);});
    return()=>{current=false;};
  },[open,reviewTarget,data.church.id,session.user.id]);
  async function prepareStudy(studyId?: string) {
    const gate: { promise: Promise<void>; studyId?: string } = { promise: Promise.resolve(), studyId };
    window.dispatchEvent(new CustomEvent("rooted:prepare-study", { detail: gate }));
    await gate.promise;
  }
  async function command(path: string, rawBody: object, erased = false) {
    if (sending.current) return;
    const acceptsVideoSources = !path || path === "/chat" || /\/(?:discuss|prepare|setup)$/.test(path);
    const videoSelectionSent = videoSources.enabled && (attachedVideoIds.length > 0 || videoSelectionKey in videoSelections);
    const body = acceptsVideoSources && videoSelectionSent ? { ...rawBody, videoSourceIds: attachedVideoIds } : rawBody;
    sending.current = true; followLatest.current=true; setBusy(true); setError("");
    const fingerprint = JSON.stringify({ path, body });
    if (attempt.current?.fingerprint !== fingerprint) attempt.current = { fingerprint, key: crypto.randomUUID() };
    try {
      await prepareStudy(selectedStudyId || existingStudyId);
      const result = await api<WorkflowSummary>(prefix + path, { method: "POST", csrf: session.csrfToken, key: attempt.current.key, body });
      attempt.current = null;
      if (!alive.current) return;
      if (erased) { setRun(null); setPlan(null); remember(""); setEraseConfirm(false); }
      else {
        accept(result.data);
        if (acceptsVideoSources && result.data.videoSourceIds) {
          const ids = result.data.videoSourceIds;
          setVideoSelections(previous => ({ ...previous, [videoSelectionKey]: ids }));
        }
        setShowConversation(true);
        setMenuOpen(false);
      }
      if (path === "" || path === "/chat") { setTask(""); setSelectedStudyId(""); }
      if ((path === "" || path.endsWith("/setup")) && attachment && attachment.status !== "success") setAttachment({ ...attachment, status:"success", detail:"Added to conversation; replies use an opening excerpt" });
      setReply("");window.dispatchEvent(new Event("rooted:workspace-refresh"));
      if (acceptsVideoSources && videoSources.enabled) videoSources.reload();
      requestAnimationFrame(()=>composer.current?.focus());
      const latest = await api<RunList>(prefix); if (alive.current) setList(latest.data);
    } catch (failure) { if (alive.current) { const detail=failure instanceof Error ? failure.message+(failure instanceof ApiError&&failure.requestId?` Reference: ${failure.requestId}`:"") : "The workflow command failed. Your entries were retained."; setError(detail); if (attachment && (path === "" || path.endsWith("/setup"))) setAttachment({ ...attachment, status:"failure", detail }); } }
    finally { sending.current = false; if (alive.current) setBusy(false); }
  }
  async function sendStudyRequest(studyId: string, message: string, savedStudyEdit = false, textSectionId?: string, earlierRequest?: string) {
    if (sending.current) return;
    const path = "/churches/" + data.church.id + "/content/" + studyId;
    sending.current = true;
    followLatest.current = true;
    setBusy(true);
    setError("");
    setSectionNotice("");
    try {
      await prepareStudy(studyId);
      const { data: current } = await api<Aggregate>(path);
      if (!current.headRevisionId) throw new Error("Save the study as a draft before requesting an edit.");
      let conversationId = videoConversations.current.get(studyId);
      if (!conversationId) {
        const { data: conversation } = await api<{ id: string }>(path + "/cowriter/conversations", { method: "POST", csrf: session.csrfToken, body: {} });
        conversationId = conversation.id;
        videoConversations.current.set(studyId, conversationId);
      }
      const selectedBlockId = savedStudyEdit ? textSectionId : blockContext?.studyId === studyId ? blockContext.id : undefined;
      const groundedTask = earlierRequest ? message + "\nEarlier edit request: " + earlierRequest.slice(0, 1950 - message.length) : message;
      const body = {
        conversationId, kind: "chat", task: groundedTask, baseRevisionId: current.headRevisionId,
        ...(savedStudyEdit ? { savedStudyEdit: true } : {}),
        ...(selectedBlockId ? { selectedBlockId } : {}),
      };
      const fingerprint = JSON.stringify({ path, body });
      if (attempt.current?.fingerprint !== fingerprint) attempt.current = { fingerprint, key: crypto.randomUUID() };
      const { data: request } = await api<{ id: string; status: string; error?: string; result?: { text: string; videoProposal?: VideoProposal; studyEdit?: StudyEdit } }>(
        path + "/cowriter/messages", { method: "POST", csrf: session.csrfToken, key: attempt.current.key, body },
      );
      if (!alive.current) return;
      if (request.status === "running") {
        setSectionNotice("The original request is still running. Send it again to check its status.");
        return;
      }
      attempt.current = null;
      if (request.status !== "completed" || !request.result) throw new Error(request.error || "The study request could not be prepared.");
      const { text, videoProposal, studyEdit } = request.result;
      setVideoTurns(previous => [...previous, { studyId, task: message, text, requestId: request.id, etag: current.etag, proposal: videoProposal, studyEdit }]);
      if (!savedStudyEdit) videoSources.reload();
      setReply("");
      setTask("");
      requestAnimationFrame(() => composer.current?.focus());
    } catch (failure) {
      if (alive.current) setError(failure instanceof Error ? failure.message : "The study request could not be prepared.");
    } finally {
      sending.current = false;
      if (alive.current) setBusy(false);
    }
  }
  function dismissVideoProposal(turn: VideoTurn) {
    setVideoTurns(previous => previous.map(item => item.requestId === turn.requestId ? { ...item, proposal: undefined, studyEdit: undefined } : item));
  }
  async function adoptVideoEdit(turn: VideoTurn) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      await prepareStudy(turn.studyId);
      const path = "/churches/" + data.church.id + "/content/" + turn.studyId + "/cowriter/requests/" + turn.requestId + "/adopt";
      const fingerprint = JSON.stringify({ path, etag: turn.etag });
      if (attempt.current?.fingerprint !== fingerprint) attempt.current = { fingerprint, key: crypto.randomUUID() };
      const { data: saved } = await api<Aggregate>(path, {
        method: "POST", csrf: session.csrfToken, etag: turn.etag, key: attempt.current.key, body: { confirmedReplacement: true },
      });
      attempt.current = null;
      if (alive.current) {
        dismissVideoProposal(turn);
        setSectionNotice(turn.studyEdit ? "Study changes saved as a draft revision. Review the updated study in Build." : saved.etag === turn.etag ? "The video source role has been updated." : "Video edit saved as a draft revision. Review the updated study in Build.");
        videoSources.reload();
        window.dispatchEvent(new Event("rooted:workspace-refresh"));
      }
    } catch (failure) {
      if (alive.current) setError(failure instanceof ApiError && [409, 412].includes(failure.status)
        ? "The study changed after this proposal. Ask for a new edit against the latest draft."
        : failure instanceof Error ? failure.message : "The study edit could not be saved.");
    } finally {
      sending.current = false;
      if (alive.current) setBusy(false);
    }
  }
  function submitSetup() {
    const source=libraryId?{librarySourceId:libraryId}:{sourceText};
    const details={batch:/\b(?:\d+|two|three|four|five|six|seven|eight|nine|ten)\s*[- ]?\s*[- ]?\s*(?:day|week|stud(?:y|ies))|\b(?:series|draft set)\b/i.test(task),...(seriesId==="new"?{createNewSeries:true}:{seriesId}),localTime,task,...source,reviewed:true,rightsConfirmed:true};
    if(run&&!run.plan)void command(`/${run.id}/setup`,{...details,version:run.version});
    else void command("",{...details,assigneeId:session.user.id});
  }
  function sendInitialMessage(contextualTask=task.trim()) {
    if(!task.trim()||sending.current)return;
    if(selectedStudyId||existingStudyId){void command("/chat",{task:contextualTask,selectedStudyId:selectedStudyId||existingStudyId});return;}
    if (sourceText.trim() && filename) {
      void command("",{...(seriesId==="new"?{createNewSeries:true}:{seriesId}),assigneeId:session.user.id,localTime,task:task.trim(),sourceText,reviewed:true,rightsConfirmed:true,batch:/\b(?:\d+|two|three|four|five|six|seven|eight|nine|ten)\s*[- ]?\s*(?:day|week|stud(?:y|ies))|\b(?:series|draft set)\b/i.test(task)});
    } else void command("/chat",{task:task.trim(),batch:/\b(?:\d+|two|three|four|five|six|seven|eight|nine|ten)\s*[- ]?\s*[- ]?\s*(?:day|week|stud(?:y|ies))|\b(?:series|draft set)\b/i.test(task)});
  }
  async function attach(selectedFile: File | undefined) {
    if (!selectedFile) return;
    setAttachment({name:selectedFile.name,status:"ready",detail:"Reading document…"});
    if (selectedFile.size > 10 * 1024 * 1024) { setError("Choose a Word document or PDF up to 10 MB."); setAttachment({name:selectedFile.name,status:"failure",detail:"File exceeds 10 MB"}); return; }
    if (!/\.(?:docx|pdf)$/i.test(selectedFile.name)) { setError("Choose a .docx Word document or PDF."); setAttachment({name:selectedFile.name,status:"failure",detail:"Unsupported file type"}); return; }
    setBusy(true); setError("");
    try {
      let text: string;
      if (/\.pdf$/i.test(selectedFile.name)) {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
        const document = await pdfjs.getDocument({ data: await selectedFile.arrayBuffer() }).promise;
        const pages: string[] = [];
        for (let number = 1; number <= document.numPages; number++) { const content = await (await document.getPage(number)).getTextContent(); pages.push(content.items.map(item => "str" in item ? item.str : "").join(" ")); }
        text = pages.join("\n\n");
      } else { const mammoth = await import("mammoth"); text = (await mammoth.extractRawText({ arrayBuffer: await selectedFile.arrayBuffer() })).value; }
      if (!text.trim()) throw new Error("No selectable text was found in this document.");
      if (new TextEncoder().encode(text).length > 6*1024*1024) throw new Error("The extracted text exceeds 6 MB. Use a shorter document.");
      if (run && showConversation) {
        const result = await api<WorkflowSummary>(`${prefix}/${run.id}/source`, { method: "POST", csrf: session.csrfToken, key: crypto.randomUUID(), body: { version: run.version, sourceText: text, filename: selectedFile.name.slice(-200), reviewed: true, rightsConfirmed: true } });
        if (alive.current) { accept(result.data); setError(""); setAttachment({name:selectedFile.name,status:"success",detail:"Added to conversation; replies use an opening excerpt"}); }
      } else if (alive.current) { setSourceText(text); setFilename(selectedFile.name.slice(-200)); setLibraryId(""); setReviewed(true); setAttachment({name:selectedFile.name,status:"ready",detail:"Ready to send with your message"}); }
    } catch (failure) { if (alive.current) { const detail=failure instanceof Error ? failure.message : "Could not read this document."; setError(detail); setAttachment({name:selectedFile.name,status:"failure",detail}); } }
    finally { if (alive.current) setBusy(false); }
  }
  function changeDay(index: number, field: "date" | "title" | "objective" | "theme" | "references", value: string) {
    if (!plan) return; const next = structuredClone(plan);
    if (field === "references") next.days[index].references = value.split("\n").map(ref => ref.trim()).filter(Boolean); else next.days[index][field] = value;
    setPlan(next);
  }
  const mappingVersion=run?.mapping.map(day=>`${day.contentId}:${day.revisionId}:${day.date}`).join('|')??'';
  useEffect(()=>{if(mappingVersion)window.dispatchEvent(new Event('rooted:workspace-refresh'));},[mappingVersion]);
  function openAssistant(){if(!run&&!selected){const slot=new URLSearchParams(window.location.search).get('slot');const study=data.content.find(item=>item.slotId===slot);if(study){setSelectedStudyId(study.id);setExistingStudyId(study.id);}}setMenuOpen(false);setOpen(true);}
  function messageWithContext(message:string){if(!blockContext)return message;const instruction=`Selected section: ${blockContext.title} (${blockContext.type}, ID ${blockContext.id}), audience ${blockContext.audience}. Apply changes only to this section; preserve other sections. Request: `;if((instruction+message).length>2000){setError('Shorten this message so the selected-section context fits within the 2,000-character request limit.');return null;}return instruction+message;}
  function findStudyForEdit(message: string) {
    const slotId = new URLSearchParams(window.location.search).get("slot");
    const onPage = existingStudies.find(item => item.slot?.id === slotId);
    const selected = existingStudies.find(item => item.content.id === selectedStudyId);
    const explicit = /\b(\d{4}-\d{2}-\d{2})\b/.exec(message)?.[1];
    const shortDate = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/.exec(message);
    if (explicit || shortDate) {
      const matches = existingStudies.filter(item => {
        const date = item.slot?.localDate ?? "";
        if (explicit) return date === explicit;
        const suffix = "-" + shortDate![1]!.padStart(2, "0") + "-" + shortDate![2]!.padStart(2, "0");
        return date.endsWith(suffix) && (!shortDate![3] || date.startsWith(shortDate![3] + "-"));
      });
      return matches.find(item => item.content.id === onPage?.content.id) ??
        matches.find(item => item.content.id === selected?.content.id) ??
        (matches.length === 1 ? matches[0] : undefined);
    }
    const workflowStudy = run?.selectedStudyId || (run?.mapping.length === 1 ? run.mapping[0]?.contentId : undefined);
    return (choosingEditStudy ? selected : onPage ?? selected) ?? existingStudies.find(item => item.content.id === (workflowStudy || existingStudyId));
  }
  function sendMessage() {
    const message = (showConversation ? reply : task).trim();
    if (!message) return;
    const namesVideo = /\b(?:videos?|clips?|excerpts?|timestamps?|YouTube)\b/i.test(message);
    const targetsEdit = /\b(?:remove|delete|replace|swap|move|put|trim|shorten|lengthen|extend|adjust|find|another|add|review|reflect|reflection|alternatives?|primary|supplemental)\b/i.test(message);
    const registersUrl = /https?:\/\//i.test(message);
    const linksYouTube = /https?:\/\/(?:[\w-]+\.)?(?:youtube\.com|youtu\.be)\//i.test(message);
    const requestsClips = /\b(?:add|include|insert|find|select|suggest|embed|incorporate)\b[^.!?\n]{0,100}\b(?:clips?|excerpts?|segments?)\b/i.test(message);
    const startsNewStudy = /\b(?:create|generate|build|prepare)\b[^.!?]{0,45}\b(?:studies|a study|new study|study plan|series)\b/i.test(message);
    const savedEdit = !startsNewStudy && !namesVideo && /\b(?:add|expand|edit|revise|rewrite|develop|deepen|dive deep|insert|elaborate)\b/i.test(message)
      && (/\b(?:stud(?:y|ies)|draft|scripture|verses?|sections?|passage)\b|\b\d{1,2}\/\d{1,2}\b/i.test(message) || !!blockContext);
    if (savedEdit) {
      const target = findStudyForEdit(message);
      if (!target) {
        setChoosingEditStudy(true);
        setError("Choose the saved study you want to edit, then send your request again.");
        return;
      }
      const studyId = target.content.id;
      const isSectionEdit = blockContext?.studyId === studyId && blockContext.type !== "video_segment" &&
        /\b(?:this|selected|current) section\b/i.test(message);
      setSelectedStudyId(studyId);
      setExistingStudyId(studyId);
      setChoosingEditStudy(false);
      const earlier = message.length < 200 && /\b(?:add to this|make the changes|apply what i asked|continue with the edit)\b/i.test(message)
        ? run?.messages.findLast(turn => turn.role === "user" && turn.text !== message &&
            /\b(?:add|expand|deepen|revise|rewrite|dive deep)\b[^.!?\n]{0,120}\b(?:section|verses?|scripture|passage)\b/i.test(turn.text) &&
            findStudyForEdit(turn.text)?.content.id === studyId)?.text
        : undefined;
      void sendStudyRequest(studyId, message, true, isSectionEdit ? blockContext.id : undefined, earlier);
      return;
    }
    const followsRoleQuestion = !!videoScope && videoConversations.current.has(videoScope) && /^(?:primary|supplemental)[.!]?$/i.test(message);
    if (videoSources.enabled && (followsRoleQuestion || linksYouTube && requestsClips || !registersUrl && (blockContext?.type === "video_segment" || namesVideo && targetsEdit))) {
      let target = videoScope;
      const statedDay = requestedVideoStudyDay(message);
      if (statedDay) {
        const candidates = run?.mapping.length ? run.mapping.map(day => ({ id: day.contentId, date: day.date })) :
          data.content.flatMap(study => {
            const slot = data.slots.find(slot => slot.id === study.slotId && !slot.deleted && !slot.withdrawn);
            return slot ? [{ id: study.id, date: slot.localDate }] : [];
          });
        const matches = candidates.filter(candidate => candidate.date === statedDay ||
          weekday.format(new Date(candidate.date + "T12:00:00Z")).toLowerCase() === statedDay);
        if (matches.length !== 1) {
          setError("Choose the exact study or name its full date before requesting this video edit.");
          return;
        }
        target = matches[0].id;
        if (target !== videoScope && /\b(?:move|copy|transfer)\b.*\b(?:to|into)\b/i.test(message)) {
          setError("Open the study containing the clip and ask where it should appear within that study.");
          return;
        }
      }
      if (target) {
        setSelectedStudyId(target);
        setExistingStudyId(target);
        void sendStudyRequest(target, message);
        return;
      }
    }
    const action=blockContext?(/\bduplicate\b/i.test(message)?'duplicate':/\b(?:move|put)\b/i.test(message)?(/\b(?:higher|up)\b/i.test(message)?'up':/\b(?:lower|down)\b/i.test(message)?'down':/\b(?:first|top)\b/i.test(message)?'first':/\b(?:last|bottom)\b/i.test(message)?'last':null):null):null;
    if(action){setBlockAction(action);return;}
    const contextual=messageWithContext(message);
    if(!contextual)return;
    if(showConversation&&run)void command(`/${run.id}/discuss`,{version:run.version,task:contextual});
    else sendInitialMessage(contextual);
  }
  const working = run && activeStates.has(run.state), editable = run && !working && !["drafts_saved","partially_completed","erased"].includes(run.state);
  const cancelableImage=run?.managerPlan?.tasks.some(step=>step.action==="generate_image"&&!run.managerLedger?.completed.includes(step.id)&&!run.managerLedger?.canceled?.includes(step.id)&&run.managerLedger?.artifacts?.some(item=>item.taskId===step.id));
  const dayIndex=run?.mapping.length??0;
  const intentReview=Boolean(run?.sequential&&!run.intentConfirmed);
  const dirtyPlan = Boolean(run?.plan && plan && JSON.stringify(run.plan) !== JSON.stringify(plan));
  const existingStudies = data.content.map(content => ({ content, slot: data.slots.find(slot => slot.id === content.slotId) })).filter(item => item.slot && !item.slot.deleted && !item.slot.withdrawn).sort((a, b) => (b.slot?.localDate ?? "").localeCompare(a.slot?.localDate ?? ""));
  const chosenStudy = existingStudies.find(item => item.content.id === existingStudyId);
  const readyPrimaryVideo = videoSources.items.some(source => source.role === "primary" && source.analysis && attachedVideoIds.includes(source.id));
  function selectVideoSource(id: string, checked: boolean) {
    setVideoSelections(previous => {
      const ids = previous[videoSelectionKey] ?? selectedVideoIds;
      if (checked && (ids.includes(id) || ids.length >= 5)) return previous;
      return { ...previous, [videoSelectionKey]: checked ? [...ids, id] : ids.filter(value => value !== id) };
    });
  }
  const managerTargetHref = (targetId: string | null, taskId: string) => { const artifactIds = run?.managerLedger?.artifacts?.filter(item => item.taskId === taskId).map(item => item.artifactId) ?? []; const day = run?.mapping.find(item => item.contentId === targetId || artifactIds.includes(item.revisionId)); return day ? `/studies?church=${data.church.id}&month=${day.date.slice(0, 7)}&slot=${day.slotId}&cowriter=1` : undefined; };
  if (!mounted || !allowed) return null;
  return createPortal(<>
    <button ref={launcher} type="button" className="cowriter-launcher workflow-launcher" aria-label="Open Study Co-Writer" aria-expanded={open} aria-controls={id} hidden={open} onClick={openAssistant}><CreatorIcon name="sparkles" size={26} /></button>
    <aside id={id} className={`study-cowriter cowriter-popup workflow-popup${expanded ? " cowriter-expanded" : ""}`} role="dialog" aria-label="Study Co-Writer" hidden={!open}>
      <header className="cowriter-header"><div className="cowriter-identity"><span><CreatorIcon name="sparkles" /></span><div><h2>Study Co-Writer</h2><p>{data.church.name} · {existingStudyId?String(data.content.find(item=>item.id===existingStudyId)?.head?.payload.title??"Selected study"):"Your study partner"}</p></div></div><div className="cowriter-header-actions"><CowriterMenu open={menuOpen} onOpenChange={setMenuOpen}><section><h3>Conversations</h3>{previousStudyConversations.length>0&&<label>Earlier study conversations<select aria-label="Earlier study conversations" value={earlierConversation?.id??''} onChange={async event=>{const value=event.target.value;if(!value){setEarlierConversation(null);return;}try{const {data:history}=await api<{id:string;messages:{role:string;content:string}[]}>(`/churches/${data.church.id}/content/${existingStudyId}/cowriter/conversations/${value}`);setEarlierConversation(history);setMenuOpen(false);}catch(failure){setError(failure instanceof Error?failure.message:'Conversation could not be loaded.');}}}><option value="">Choose an earlier conversation</option>{previousStudyConversations.map(item=><option key={item.id} value={item.id}>{item.title}</option>)}</select></label>}        <div className="workflow-toolbar"><label>Previous conversations<select aria-label="Previous planning conversations" value={selected} onChange={event => { setRun(null); setPlan(null); setSelectedStudyId(""); remember(event.target.value); setShowConversation(!!event.target.value); setMenuOpen(false); setError(""); }}>{<option value="">New conversation</option>}{list.items.map(item => <option key={item.id} value={item.id}>{item.theme || "Planning request"} · {(item.id===run?.id?run.state:item.state).replaceAll("_", " ")}</option>)}</select></label><button type="button" disabled={busy} onClick={() => { setRun(null); setPlan(null); setSelectedStudyId(""); remember(""); setShowConversation(false); setTask(""); setError(""); }}>New conversation</button></div>
</section><section><h3>Series destination</h3><button type="button" onClick={()=>{setSeriesId("new");setMenuOpen(false);}}>Create new series from this conversation</button><p className="fine">The series is created only when you confirm and save the first study day.</p></section><section>        {((!run && !selected)||(run&&!run.plan&&!working)) && <form onSubmit={event => { event.preventDefault(); submitSetup(); }}>
          <h3>Study planning</h3><label>Your request<textarea aria-label="Study planning request" value={task} maxLength={2000} onChange={event => setTask(event.target.value)} /></label>
          <label>Study series<select aria-label="Planning study series" value={seriesId} onChange={event => setSeriesId(event.target.value)}><option value="new">Create new series from this conversation</option>{data.series.map(series => <option key={series.id} value={series.id}>{series.title}</option>)}</select></label>
          <p>Assigned to {session.user.displayName} · {data.church.timeZone ?? "church timezone"}</p><label>Local study time<input aria-label="Planned study time" type="time" value={localTime} onChange={event => setLocalTime(event.target.value)} /></label>
          <h3>Sources</h3><label>Reviewed library source<select aria-label="Planning library source" value={libraryId} onChange={event => { setLibraryId(event.target.value); const source = sources.find(source => source.id === event.target.value); if (source) setSourceText(source.payload.spans?.map(span => span.text).join("\n") ?? ""); setReviewed(false); }}><option value="">Paste or upload text instead</option>{sources.map(source => <option key={source.id} value={source.id}>{source.payload.spans?.[0]?.text.slice(0, 65) || source.id}</option>)}</select></label>
          <label>Review sermon outline<textarea aria-label="Planning sermon outline" value={sourceText} maxLength={6*1024*1024} readOnly={!!libraryId} onChange={event => { setSourceText(event.target.value); setFilename(""); setReviewed(false); }} placeholder="Include the sermon passage, for example John 6:68." /></label>
          <button type="button" onClick={() => file.current?.click()}>Attach Word or PDF (up to 10 MB)</button>
          <label className="workflow-check"><input type="checkbox" checked={reviewed} onChange={event => setReviewed(event.target.checked)} /> I reviewed this source and have permission to use it.</label>
          <p>The co-writer will propose a direction for review before creating drafts. A confirmed series can be saved together.</p><button className="primary" type="submit" disabled={busy || waitingPrimaryVideo || (!sourceText.trim() && !readyPrimaryVideo) || (!!sourceText.trim() && !reviewed) || (!run && !task.trim()) || !list.configured}>{run?"Develop the study plan":"Discuss my request"}</button>{!list.configured && <p>The Azure co-writer is not configured or enabled.</p>}
        </form>}
</section>{run&&plan&&run.plan&&<section className="workflow-content"><h3>Study direction and sources</h3>            <details><summary>Reviewed source and grounding</summary><p className="cowriter-proposed-text">{run.sourceText}</p><small>Source version {run.sourceId}; Scripture references require human verification.</small></details>
            <details open={!(["drafts_saved","partially_completed"] as string[]).includes(run.state)}><summary>{["drafts_saved","partially_completed"].includes(run.state)?"View agreed plan and direction":"Review the current day and direction"}</summary><fieldset disabled={busy || !editable} className="workflow-direction"><legend>Plan and direction</legend>
              <label>Overall theme<input aria-label="Workflow theme" value={plan.theme} onChange={event => setPlan({ ...plan, theme: event.target.value })} /></label>
              <label>Week beginning Sunday<input aria-label="Workflow week beginning" disabled={run.sequential} type="date" value={plan.weekStart} onChange={event => setPlan({ ...plan, weekStart: event.target.value })} /></label>
              <label>Daily progression<textarea aria-label="Workflow progression" value={plan.progression} onChange={event => setPlan({ ...plan, progression: event.target.value })} /></label>
              {([['audience', 'Audience'], ['takeaway', 'Central takeaway'], ['depth', 'Reading depth'], ['translation', 'Translation preference'], ['illustrations', 'Illustrations'], ['application', 'Application direction']] as const).map(([key, label]) => <label key={key}>{label}<textarea aria-label={label} value={plan.direction[key]} onChange={event => setPlan({ ...plan, direction: { ...plan.direction, [key]: event.target.value } })} /></label>)}
              {plan.assumptions.length > 0 && <div><strong>Proposed assumptions</strong><ul>{plan.assumptions.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
              {plan.questions.length > 0 && <div><strong>Optional discussion prompts for readers</strong><ul>{plan.questions.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
              {plan.days.map((day, index) => (!run.sequential||index===dayIndex) && <section key={index} className="workflow-day-card"><h4>Day {index + 1}</h4><label>Date<input type="date" aria-label={`Day ${index + 1} date`} value={day.date} onChange={event => changeDay(index, "date", event.target.value)} /></label><label>Title<input aria-label={`Day ${index + 1} title`} value={day.title} onChange={event => changeDay(index, "title", event.target.value)} /></label><label>Objective<textarea aria-label={`Day ${index + 1} objective`} value={day.objective} onChange={event => changeDay(index, "objective", event.target.value)} /></label><label>Theme<textarea aria-label={`Day ${index + 1} theme`} value={day.theme} onChange={event => changeDay(index, "theme", event.target.value)} /></label><label>References · one per line<textarea aria-label={`Day ${index + 1} references`} value={day.references.join("\n")} onChange={event => changeDay(index, "references", event.target.value)} /></label></section>)}
              <button type="button" className="primary" disabled={!editable} onClick={() => void command(`/${run.id}/plan`, { version: run.version, plan })}>Save direction changes</button>
            </fieldset></details>
</section>}{run&&<section className="workflow-content"><h3>Activity and usage</h3><p className="workflow-status" role="status">{run.state.replaceAll("_", " ")} · {run.tokensUsed.toLocaleString()} tokens used · {run.tokensReserved.toLocaleString()} reserved</p>
          {run.managerPlan && <CowriterManagerStatus plan={run.managerPlan} ledger={run.managerLedger} targetHref={managerTargetHref} />}
          {run.managerPlan?.tasks.filter(step=>step.action==="request_review"&&step.targetId&&!run.managerLedger?.completed.includes(step.id)&&step.dependsOn.every(id=>run.managerLedger?.completed.includes(id))).map(step=>{const day=run.mapping.find(item=>item.contentId===step.targetId);if(!day)return null;return <section key={step.id} className="workflow-confirmation" aria-label="Request pastoral review"><h3>Request review for {day.date}</h3><p>A separate eligible reviewer must approve the current draft before publication.</p><label>Reviewer<select value={reviewApproverId} onChange={event=>setReviewApproverId(event.target.value)}><option value="">Choose a reviewer</option>{reviewApprovers.map(item=><option key={item.userId} value={item.userId}>{item.displayName}</option>)}</select></label><label>Note to reviewer<textarea value={reviewNote} maxLength={10000} onChange={event=>setReviewNote(event.target.value)} /></label><button type="button" disabled={busy||!reviewApproverId} onClick={()=>void command(`/${run.id}/manager/request-review`,{version:run.version,taskId:step.id,revisionId:day.revisionId,approverId:reviewApproverId,note:reviewNote,confirmed:true})}>Send review request</button></section>;})}
          {run.managerPlan?.tasks.filter(step=>step.action==="publish_study"&&step.targetId&&!run.managerLedger?.completed.includes(step.id)&&step.dependsOn.every(id=>run.managerLedger?.completed.includes(id))).map(step=>{const ready=run.publicationReadiness.find(item=>item.contentId===step.targetId);const day=run.mapping.find(item=>item.contentId===step.targetId);if(!ready||!day)return null;const publishable=ready.status==="approved"&&!!ready.approvalId&&!!ready.etag&&ready.missingFields.length===0;return <section key={step.id} className="workflow-confirmation" aria-label="Confirm publication"><h3>Publish approved study for {day.date}</h3><p>{publishable?"This exact approved revision is ready. Confirming creates its publication record.":"Publication is waiting for complete content and current human approval."}</p><button type="button" disabled={busy||!publishable||!caps.includes("publication:schedule")} onClick={()=>void command(`/${run.id}/manager/publish`,{version:run.version,taskId:step.id,expectedEtag:ready.etag,revisionId:ready.revisionId,approvalId:ready.approvalId,confirmed:true})}>Confirm and publish exact revision</button>{!caps.includes("publication:schedule")&&<p>Your role cannot publish studies.</p>}</section>;})}
          {run.orchestration?.length > 0 && <section aria-label="Co-Writer task progress"><h3>Task progress</h3><ul>{run.orchestration.map(step => <li key={step.id}>{step.label} · {step.state.replaceAll("_", " ")}{step.errorCode === "capability_unavailable" ? " · This capability is not connected yet" : ""}{step.state === "waiting_for_approval" ? " · Human review required" : ""}</li>)}</ul></section>}
          {run.jobs.length > 0 && <section aria-label="Workflow progress"><h3>Model steps</h3><ul>{run.jobs.map(job => <li key={job.id}>{job.date ?? "Plan"} · {job.state.replaceAll("_", " ")}{job.usage ? ` · ${job.usage.inputTokens + job.usage.outputTokens} tokens` : ""}{job.error && <p>{job.error}</p>}</li>)}</ul></section>}
          {(working||cancelableImage) && <button type="button" disabled={busy} onClick={() => void command(`/${run.id}/cancel`, { version: run.version })}>Cancel remaining work</button>}
          {(run.state === "failed" || run.state === "paused_conflict") && <button type="button" disabled={busy} onClick={() => void command(`/${run.id}/retry`, { version: run.version })}>{!run.plan?"Retry message":run.sequential?"Retry current day":"Retry failed days only"}</button>}
</section>}<section><h3>Privacy</h3><p>Private to you and this church. Saved conversations are available for 30 days.</p>{run&&<>          <details><summary>Delete private workflow content</summary><p>Removes private discussion, source copies and staged results. Already saved studies, numeric usage and retained audit/backup records remain.</p><label className="workflow-check"><input type="checkbox" checked={eraseConfirm} onChange={event => setEraseConfirm(event.target.checked)} /> Delete this workflow's private content</label><button type="button" disabled={busy || !eraseConfirm} onClick={() => void command(`/${run.id}/erase`, { confirmed: true }, true)}>Delete workflow content</button></details></>}</section></CowriterMenu><button type="button" className="cowriter-icon-button" aria-label={expanded ? "Restore planning panel size" : "Expand planning panel"} aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>{expanded ? "↙" : "↗"}</button><button ref={closeButton} type="button" className="cowriter-icon-button" aria-label="Close Study Co-Writer" onClick={() => { setOpen(false); launcher.current?.focus(); }}>×</button></div></header>
      <div ref={chat} className={`cowriter-chat workflow-content${dragging ? " cowriter-drop-active" : ""}`} onDragEnter={event => { if (event.dataTransfer.types.includes("Files")) { event.preventDefault(); setDragging(true); } }} onDragOver={event => { if (event.dataTransfer.types.includes("Files")) event.preventDefault(); }} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }} onDrop={event => { event.preventDefault(); setDragging(false); void attach(event.dataTransfer.files[0]); }} onScroll={()=>{const node=chat.current;if(node)followLatest.current=node.scrollHeight-node.scrollTop-node.clientHeight<64;}}>
        {(!showConversation || choosingEditStudy) && <section className="cowriter-proposal" aria-label="Choose existing study"><h3>Work on an existing study</h3><p>Select a scheduled study to edit its content or move its date. New study planning remains available below.</p><select aria-label="Existing study" value={existingStudyId} onChange={event => {setExistingStudyId(event.target.value);setSelectedStudyId(event.target.value);setBlockContext(null);}}><option value="">Select a scheduled study</option>{existingStudies.map(({ content, slot }) => <option key={content.id} value={content.id}>{slot!.localDate} · {String(content.head?.payload.title ?? "Untitled study")}</option>)}</select>{chosenStudy&&<p role="status">Working on {String(chosenStudy.content.head?.payload.title??'Selected study')}. Send your request below.</p>}</section>}
        {earlierConversation&&<section aria-label="Earlier study conversation"><h3>Earlier study conversation</h3><p>Saved history for this study. New work continues in the current conversation below.</p>{earlierConversation.messages.map((message,index)=><div key={index} className={`cowriter-message ${message.role==='user'?'user':'agent'}`}><p>{message.content}</p></div>)}{earlierConversation.sourceText&&<details><summary>Earlier reviewed source</summary><p>{earlierConversation.sourceConfirmed?'Reviewed source':'Unconfirmed source'}</p><pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{earlierConversation.sourceText}</pre></details>}<button type="button" onClick={()=>setEarlierConversation(null)}>Close history</button></section>}
        {blockContext&&<div className="cowriter-section-context"><p>Working on: {blockContext.title} · {blockContext.audience}</p><button type="button" onClick={()=>{setBlockContext(null);setBlockAction(null);}}>Clear section context</button></div>}
        {sectionNotice&&<p role="status">{sectionNotice}</p>}
        {blockAction&&blockContext&&<section className="workflow-confirmation" aria-label="Review section change"><h3>Review section change</h3><p>{blockAction} · {blockContext.title}</p><button type="button" disabled={busy} onClick={()=>{const operation:{studyId:string;id:string;action:string;applied:boolean;reason?:string}={studyId:blockContext.studyId,id:blockContext.id,action:blockAction,applied:false};window.dispatchEvent(new CustomEvent('rooted:block-operation',{detail:operation}));if(operation.applied){setBlockAction(null);setTask('');setReply('');setSectionNotice('Section updated in the editor. Autosave will save a draft revision.');}else setError(operation.reason??'Open this study in Build before applying the section change.');}}>Apply section change</button><button type="button" onClick={()=>setBlockAction(null)}>Keep current order</button></section>}
        {dragging && <div className="cowriter-drop-overlay">Drop a Word document or PDF to add it as context</div>}
        <div ref={videoPanel} hidden={!videoSourcesOpen}><VideoSourcePanel key={videoSelectionKey} controller={videoSources} csrf={session.csrfToken} studyId={videoScope || undefined} disabled={busy} selectedIds={attachedVideoIds} selectionLimitReached={attachedVideoIds.length >= 5} onSelect={selectVideoSource} policySettingsHref={videoPolicySettingsHref(data.church.id, caps)} open={videoSourcesOpen} onToggle={setVideoSourcesOpen} /></div>
        {!videoSourcesOpen && attachedVideoIds.length > 0 && <p><button type="button" onClick={() => setVideoSourcesOpen(true)}>{attachedVideoIds.length} video {attachedVideoIds.length === 1 ? "source" : "sources"} attached</button></p>}
        {processingVideo ? <p className="cowriter-thinking" role="status">Video processing is underway. Open Sources to see its current stage.</p> : waitingPrimaryVideo && <p role="status">The primary video needs completed analysis before it can ground a new study.</p>}
        {displayedVideoTurns.map(turn => <div key={turn.requestId}>
          <div className="cowriter-message user"><p>{turn.task}</p></div>
          <div className="cowriter-message agent"><p>{turn.text}</p></div>
          {turn.studyEdit && <section className="workflow-confirmation" aria-label="Review study edit">
            <h3>Review study edit</h3>
            {turn.studyEdit.changes.map((change, index) => <div key={index}><h4>{change.title}</h4><p className="cowriter-proposed-text">{change.text}</p></div>)}
            <button type="button" disabled={busy} onClick={() => void adoptVideoEdit(turn)}>Apply to draft</button>
            <button type="button" disabled={busy} onClick={() => dismissVideoProposal(turn)}>Dismiss proposal</button>
          </section>}
          {turn.proposal && <section className="workflow-confirmation" aria-label="Review video edit">
            <h3>Review video edit</h3>
            <p>{turn.proposal.description}</p>
            <button type="button" disabled={busy} onClick={() => void adoptVideoEdit(turn)}>Apply video edit</button>
            <button type="button" disabled={busy} onClick={() => dismissVideoProposal(turn)}>Dismiss proposal</button>
          </section>}
        </div>)}
        {attachment && <div className={`cowriter-attachment ${attachment.status}`} role="status"><span aria-hidden="true">{attachment.status==="success"?"✓":attachment.status==="failure"?"×":"…"}</span><strong>{attachment.name}</strong><small>{attachment.detail}</small></div>}
        {showConversation && !run && selected && <p role="status">Loading your saved workflow…</p>}
        {showConversation && run && <>
          
          {run.error && <p role="alert">{run.error}</p>}
          {run.orchestration?.length > 0 && <section aria-label="Co-Writer task progress" className="workflow-confirmation"><h3>Task progress</h3><p>{run.orchestration.filter(step=>step.state==="completed").length} of {run.orchestration.length} steps completed · {run.orchestration.filter(step=>step.state==="waiting_for_approval").length} awaiting review · {run.orchestration.filter(step=>step.state==="failed").length} need attention</p><details><summary>View all task steps</summary><ul>{run.orchestration.map(step=><li key={step.id}>{step.label} · {step.state.replaceAll("_"," ")}{step.errorCode === "capability_unavailable" ? " · This capability is not connected yet" : ""}</li>)}</ul></details></section>}
          {run.reviews?.length>0&&<section aria-label="Study reference checks" className="workflow-confirmation"><h3>Reference checks</h3><p>{run.reviews.length} saved {run.reviews.length===1?"revision has":"revisions have"} passed reference, KJV, field and source checks. Later edits need fresh review. {run.publicationReadiness.length>0&&run.publicationReadiness.every(item=>item.approvalId&&["approved","scheduled","published"].includes(item.status))?"All current study revisions have human approval.":"Human approval is still required for the remaining drafts."}</p><details><summary>View checks by study</summary><ul>{run.reviews.map(review=><li key={review.id}>{review.date} · {review.checks.length} checks passed · {review.warningCount} model warnings · <a href={`/studies?church=${data.church.id}&month=${review.date.slice(0,7)}&slot=${run.mapping.find(item=>item.contentId===review.contentId)?.slotId??""}`}>Open draft</a></li>)}</ul></details></section>}
          {run.publicationReadiness?.length>0&&run.orchestration.some(step=>step.id==="publish")&&<section aria-label="Publication readiness" className="workflow-confirmation"><h3>Publication handoff</h3><p>{run.publicationReadiness.filter(item=>item.status==="approved"||item.status==="published").length} of {run.publicationReadiness.length} studies approved or published. Review and approval requests must be completed in each study.</p><details><summary>View readiness by study</summary><ul>{run.publicationReadiness.map(item=>{const day=run.mapping.find(day=>day.contentId===item.contentId);return <li key={item.contentId}>{day?.date} · {item.status.replaceAll("_"," ")}{item.missingFields.length?` · Missing: ${item.missingFields.join(", ")}`:""}{!item.checksCurrent?" · Workflow checks are for an older revision":""}{item.reviewRequestId?" · Review requested":" · No current review request"}{day&&<> · <a href={`/studies?church=${data.church.id}&month=${day.date.slice(0,7)}&slot=${day.slotId}`}>Open study</a></>}</li>;})}</ul></details></section>}
          {run.selectedSourceExcerpt && run.plan && <details><summary>Review the source excerpt used for this study</summary><p className="cowriter-proposed-text">{run.selectedSourceExcerpt}</p></details>}
          <div className="cowriter-messages" role="log" aria-label="Planning conversation history">{run.messages.map((message,index)=><div className={`cowriter-message ${message.role==='assistant'?'agent':'user'}`} key={index}><strong className="sr-only">{message.role==='user'?'You':'Study Co-writer'}</strong><p>{message.text}</p></div>)}</div>
          {run.managerPlan?.tasks.filter(step=>step.action==="generate_image"&&step.targetId&&run.managerLedger?.completed.includes(step.id)).map(step=>{const assetId=run.managerLedger?.artifacts?.filter(item=>item.taskId===step.id).at(-1)?.artifactId;const attachTask=run.managerPlan?.tasks.find(item=>item.action==="attach_image"&&item.targetId===step.targetId&&item.dependsOn.includes(step.id));const day=run.mapping.find(item=>item.contentId===step.targetId);if(!assetId||!day||!attachTask||run.managerLedger?.completed.includes(attachTask.id))return null;return <figure key={step.id} className="workflow-confirmation"><img src={`/api/v1/churches/${data.church.id}/content/${day.contentId}/images/${assetId}/file`} alt="Proposed study illustration awaiting your description" loading="lazy" style={{maxWidth:"100%",maxHeight:320}} /><figcaption>Image for {day.date}. Confirm this visual or request an adjustment before continuing.</figcaption><label>Description for readers<input value={imageAltText[step.id]??""} maxLength={500} onChange={event=>setImageAltText(previous=>({...previous,[step.id]:event.target.value}))} /></label><button type="button" disabled={busy||(imageAltText[step.id]??"").trim().length<10} onClick={()=>void command(`/${run.id}/manager/attach-image`,{version:run.version,taskId:attachTask.id,baseRevisionId:day.revisionId,assetId,altText:(imageAltText[step.id]??"").trim(),confirmed:true})}>Confirm image & attach to draft</button><label>What should change?<textarea value={imageAdjustment[step.id]??""} maxLength={2000} onChange={event=>setImageAdjustment(previous=>({...previous,[step.id]:event.target.value}))} /></label><button type="button" disabled={busy||!(imageAdjustment[step.id]??"").trim()} onClick={()=>void command(`/${run.id}/manager/adjust-image`,{version:run.version,taskId:step.id,assetId,prompt:(imageAdjustment[step.id]??"").trim()})}>Adjust image</button></figure>;})}
          {run.mapping.length > 0 && <section aria-label="Created study drafts"><h3>{run.state==="drafts_saved"?"All study days saved":run.state==="partially_completed"?"All study drafts saved":"Confirmed days saved"}</h3><p>Open each day to review its complete draft. Human final approval is still required.{run.state==="partially_completed"?" Other requested work still needs attention below.":""}</p><ul>{run.mapping.map(day => <li key={day.slotId}><a href={`/studies?church=${data.church.id}&month=${day.date.slice(0, 7)}&slot=${day.slotId}`}>Open study for {day.date}</a></li>)}</ul></section>}
          {(run.state==='failed'||run.state==='paused_conflict')&&<section className="workflow-confirmation" aria-label="Retry failed workflow"><p>The last step failed. Your confirmed direction is preserved.</p><button type="button" className="primary" disabled={busy||!!working} onClick={()=>void command(`/${run.id}/retry`,{version:run.version})}>{run.plan?'Retry failed draft step':'Retry planning step'}</button></section>}
{!run.plan&&!working&&run.messages.length>=4&&run.messages.some(message=>message.role==='user'&&/\d+:\d+/.test(message.text))&&<button type="button" className="primary" disabled={busy} onClick={()=>void command(`/${run.id}/prepare`,{version:run.version})}>Prepare the discussed study plan</button>}
{run.plan && intentReview && <section className="workflow-confirmation" aria-label="Confirm request understanding"><h3>Have I understood your request?</h3><p>{run.plan.days.length} studies · week beginning {run.plan.weekStart} · {run.plan.theme}</p><p>Audience: {run.plan.direction.audience}. {run.plan.progression}</p><ul>{run.plan.days.map((day,index)=><li key={day.date}>Day {index+1}: {day.date} · {day.title}</li>)}</ul>{run.plan.assumptions.map((item,index)=><p key={index}>{item}</p>)}{run.plan.questions.length>0&&<div><strong>Optional discussion prompts for readers</strong><ul>{run.plan.questions.map((question,index)=><li key={index}>{question}</li>)}</ul></div>}<p>Discuss any adjustments below. Confirming creates the first reviewed study as a private draft and starts the requested specialist work.</p>{run.conversationSource&&!run.sourceReviewed&&<><details><summary>Review the notes used from this conversation</summary><p className="cowriter-proposed-text">{run.sourceText}</p></details><label className="workflow-check"><input type="checkbox" checked={reviewConversationSource} onChange={event=>setReviewConversationSource(event.target.checked)} /> I reviewed these notes and have permission to use them as the study grounding.</label></>}<button type="button" className="primary" disabled={busy||!!working||(run.conversationSource&&!run.sourceReviewed&&!reviewConversationSource)} onClick={()=>void command(`/${run.id}/intent`,{version:run.version,planHash:run.planHash,confirmed:true,reviewedSource:reviewConversationSource,createDraft:true})}>Confirm plan & create draft</button>{(busy||working)&&<p role="status">Wait for the current Co-writer response to finish.</p>}{run.conversationSource&&!run.sourceReviewed&&!reviewConversationSource&&<p role="status">Review the conversation notes and check the permission box above to continue.</p>}</section>}
          {run.plan && plan && !intentReview && <>
{run.state!=="awaiting_generation_confirmation" && !["drafts_saved","partially_completed","failed","paused_conflict"].includes(run.state) && <section className="workflow-confirmation" aria-label="Proposed study day"><h3>Day {dayIndex+1}: {plan.days[dayIndex]?.title}</h3><p>{plan.days[dayIndex]?.date} · {plan.days[dayIndex]?.references.join(", ")}</p><p>{plan.days[dayIndex]?.objective}</p><p>Tell me what to adjust, or review this direction to continue. Detailed editing is available in the menu.</p><button className="primary" type="button" disabled={busy||!!working} onClick={()=>void command(`/${run.id}/plan`,{version:run.version,plan})}>{run.sequential?`Review day ${dayIndex+1} direction`:"Review agreed direction"}</button></section>}
            {run.state === "awaiting_generation_confirmation" && <section className="workflow-confirmation"><h3>{run.sequential?`Confirm creation of day ${dayIndex+1}`:"Confirm this draft set"}</h3><p>Assigned to {session.user.displayName}, {run.localTime} · {run.timeZone}.</p><ul>{run.plan.days.filter((_,index)=>!run.sequential||index===dayIndex).map(day => <li key={day.date}>{day.date} · {day.title}<p>{day.objective}</p><p>{day.references.join(", ")}</p></li>)}</ul><p>{run.sequential?"Only this day will be created. The next day waits for your separate review and confirmation.":"These confirmed days will be saved together as drafts."} No final approval, publication or messages.</p><button className="primary" type="button" disabled={busy || dirtyPlan} onClick={() => void command(`/${run.id}/confirm`, { version: run.version, planHash: run.planHash, sourceHash: run.sourceHash, profileHash: run.profileHash, confirmed: true })}>{run.sequential?`Confirm & create day ${dayIndex+1}`:`Confirm direction & generate ${run.plan.days.length} drafts`}</button>{dirtyPlan && <p>Review your updated direction before confirming creation.</p>}</section>}
          </>}

        </>}
        {(busy||(showConversation&&working)) && <p className="cowriter-thinking" role="status">{run?.state === "plan_queued" || run?.state === "queued" ? "Co-Writer is waiting for the next step to start…" : "Co-Writer is preparing your response…"}</p>}{error && <p role="alert">{error}</p>}
      </div>
      {selectedStudyId&&!showConversation&&!videoSourcesOpen&&blockContext?.type!=="video_segment"&&!displayedVideoTurns.length&&<p role="status">This managed workflow will update the selected scheduled study after you review and confirm its specialist plan.</p>}
      <form className="cowriter-composer" onSubmit={event=>{event.preventDefault();followLatest.current=true;sendMessage();}}>
        <textarea ref={composer} aria-label="Message the Study Co-Writer" placeholder="Message your co-writer…" value={showConversation?reply:task} maxLength={2000} disabled={busy||!!(showConversation&&working)} onChange={event=>{if(showConversation)setReply(event.target.value);else setTask(event.target.value);}} onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();event.currentTarget.form?.requestSubmit();}}} />
        <div><span><button type="button" aria-label="Attach Word document or PDF" disabled={busy||!!working} onClick={() => file.current?.click()}><CreatorIcon name="paperclip" /></button>{videoSources.enabled && <button type="button" aria-label="Attach YouTube video" aria-expanded={videoSourcesOpen} disabled={busy} onClick={() => setVideoSourcesOpen(value => !value)}><CreatorIcon name="video" /></button>}</span><button className="cowriter-send" type="submit" aria-label="Send planning message" disabled={busy||!!(showConversation&&(working||!run))||!(showConversation?reply:task).trim()}><CreatorIcon name="send" /></button></div>
      </form>
      <input ref={file} className="sr-only" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.pdf,application/pdf" aria-label="Planning source file" onChange={event => { void attach(event.target.files?.[0]); event.target.value = ""; }} />
    </aside>
  </>, document.body);
}
