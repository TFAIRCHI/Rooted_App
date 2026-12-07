"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Artifact, SourceInput, TurnInput, TurnResult } from "../../backend/contracts/cowriter-v2";
import { sseData } from "../../backend/contracts/sse";
import { api, apiResponse, ApiError, type Session } from "../lib/api";
import type { WorkspaceData } from "../lib/types";
import { extractConversationFile, extractVideoFrames } from "../lib/cowriter-v2-sources";
import { useVideoSources } from "../lib/video-sources";
import type { WorkflowSummary } from "../../backend/contracts/study-workflow";
import { VideoSourcePanel } from "./video-source-panel";
import { StudyVideoPlayer } from "./study-video-player";

type Turn = { id: string; ordinal: number; text: string; state: string; result: TurnResult | null };
type Source = { id: string; name: string; kind: string; status: "ready" | "partial" | "unavailable" | "processing"; nativeId?: string; detail?: string };
type Thread = { id: string; turns: Turn[]; sources: Source[]; selectedSourceIds: string[]; more: boolean; cursor: number };
type HistoryItem = { id: string; createdAt: string; updatedAt: string };
type HistoryPage = { items: HistoryItem[]; more: boolean };
type PendingFile = { id: string; file: File; state: "reading" | "failed"; error?: string };
type EntryStatus = { enabled: boolean; stream?: boolean; textStreaming?: boolean; nativeSources?: boolean; vision?: boolean; visualDerivatives?: boolean; ocr?: boolean; audio?: boolean; website?: boolean };

function youtubeLink(text: string) {
  return text.match(/https:\/\/(?:youtu\.be\/[\w-]{11}|(?:www\.|m\.)?youtube\.com\/(?:watch\?v=|shorts\/)[\w-]{11})(?![\w-])/i)?.[0] ?? "";
}

function PlanPreview({ artifact }: { artifact: Extract<Artifact, { kind: "plan.v1" }> }) {
  return <section aria-label="Study plan proposal">
    <h3>{artifact.plan.title}</h3>
    <p>Proposed plan for {artifact.plan.audience}</p>
    <ol>{artifact.plan.days.map(day => <li key={day.date}><strong>{day.date} · {day.title}</strong><p>{day.objective}</p><p>{day.discussion}</p>{day.references.length > 0 && <p>{day.references.join(', ')}</p>}</li>)}</ol>
  </section>;
}
function SafeText({ text }: { text: string }) {
  const inline = (value: string) => value.split(/(\*\*[^*\n]+\*\*)/g).map((piece, part) =>
    piece.startsWith("**") && piece.endsWith("**") ? <strong key={part}>{piece.slice(2, -2)}</strong> : piece);
  return <>{text.split(/\n\s*\n/).map((paragraph, index) => {
    const lines = paragraph.split("\n");
    if (lines.every(line => /^\s*[-*] .+/.test(line))) return <ul key={index}>{lines.map((line, item) =>
      <li key={item}>{inline(line.replace(/^\s*[-*] /, ""))}</li>)}</ul>;
    if (lines.every(line => /^\s*\d+\. .+/.test(line))) return <ol key={index}>{lines.map((line, item) =>
      <li key={item}>{inline(line.replace(/^\s*\d+\. /, ""))}</li>)}</ol>;
    const heading = /^#{1,6} (.+)$/.exec(lines[0] ?? "");
    if (heading) return <div key={index}><h3>{inline(heading[1]!)}</h3>{lines.length > 1 && <p>{inline(lines.slice(1).join("\n"))}</p>}</div>;
    return <p key={index}>{inline(paragraph)}</p>;
  })}</>;
}
function failureMessage(error: unknown) {
  return error instanceof ApiError ? error.message : "The connection was interrupted. Try again when you’re ready.";
}

export function CowriterEntry({ data, session, expanded }: { data: WorkspaceData; session: Session; expanded: boolean }) {
  const [status, setStatus] = useState<EntryStatus | null>(null);
  const canUseAi = session.churches.some(church => church.id === data.church.id && church.capabilities.includes("ai:use"));
  const prefix = `/churches/${data.church.id}/cowriter-v2`;
  useEffect(() => {
    if (!canUseAi) return;
    let active = true;
    void api<EntryStatus>(prefix + "/status")
      .then(result => { if (active) setStatus(result.data); })
      .catch(() => { if (active) setStatus({ enabled: false }); });
    return () => { active = false; };
  }, [canUseAi, prefix]);
  if (canUseAi && !status) return expanded ? <p role="status">Opening Study Co-Writer…</p> : null;
  if (canUseAi && status?.enabled) return <Conversation data={data} prefix={prefix} session={session} expanded={expanded}
    stream={Boolean(status.stream)} textStreaming={Boolean(status.textStreaming)}
    nativeSources={Boolean(status.nativeSources)} vision={Boolean(status.vision)} visualDerivatives={Boolean(status.visualDerivatives)}
    ocr={Boolean(status.ocr)} audio={Boolean(status.audio)} website={Boolean(status.website)} />;
  if (expanded) return <section className="card"><h1>Study Co-Writer</h1><p>The Co-Writer is unavailable for this workspace.</p>
    <Link href={`/studies?church=${data.church.id}`}>Open Study Studio</Link></section>;
  return null;
}

function Conversation({ data, prefix, session, expanded, stream, textStreaming, nativeSources, vision, visualDerivatives, ocr, audio, website }: {
  data: WorkspaceData; prefix: string; session: Session; expanded: boolean; stream: boolean; textStreaming: boolean; nativeSources: boolean; vision: boolean; visualDerivatives: boolean; ocr: boolean; audio: boolean; website: boolean;
}) {
  const [open, setOpen] = useState(expanded);
  const [thread, setThread] = useState<Thread | null>(null);
  const [threads, setThreads] = useState<HistoryPage>({ items: [], more: false });
  const [legacy, setLegacy] = useState<{ id: string; title: string | null; updatedAt: string }[]>([]);
  const workflowId = useSearchParams()?.get("workflow");
  const [workflow, setWorkflow] = useState<WorkflowSummary | null>(null);
  useEffect(() => {
    if (!workflowId || !/^[\da-f-]{36}$/i.test(workflowId)) return;
    let active = true;
    void api<WorkflowSummary>(`/churches/${data.church.id}/study-workflows/${workflowId}`)
      .then(({ data }) => { if (active) setWorkflow(data); })
      .catch(() => { if (active) setWorkflow(null); });
    return () => { active = false; };
  }, [data.church.id, workflowId]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [live, setLive] = useState<{ id: string; task: string; text: string; recovering?: boolean; checking?: boolean } | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [unsure, setUnsure] = useState<TurnInput | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [studyId, setStudyId] = useState("");
  const [block, setBlock] = useState<{ id: string; title: string } | null>(null);
  const [planContext, setPlanContext] = useState<{ id: string; title: string } | null>(null);
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [draftRights, setDraftRights] = useState("");
  const [sourceMenu, setSourceMenu] = useState(false);
  const [sermons, setSermons] = useState<{ id: string; name: string; date: string }[]>([]);
  const [sourcePicker, setSourcePicker] = useState<"study" | "scripture" | "sermon" | "youtube" | "website" | "reuse" | null>(null);
  const [scripture, setScripture] = useState("");
  const videoOpen = sourcePicker === "youtube";
  const [videoHint, setVideoHint] = useState("");
  const [webUrl, setWebUrl] = useState("");
  const [webPending, setWebPending] = useState(false);
  const video = useVideoSources(data.church.id, undefined, open && nativeSources && videoOpen);
  const [deleteReview, setDeleteReview] = useState(false);
  const [preview, setPreview] = useState(true);
  const [usePolling, setUsePolling] = useState(!stream);
  const launcher = useRef<HTMLButtonElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const contextMenu = useRef<HTMLDivElement>(null);
  const plus = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!sourceMenu && !sourcePicker) return;
    function outside(event: PointerEvent) {
      if (!contextMenu.current?.contains(event.target as Node)) {
        setSourceMenu(false);
        setSourcePicker(null);
      }
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [sourceMenu, sourcePicker]);
  const log = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const active = useRef("");
  const loadingThread = useRef<Promise<string> | null>(null);
  const cursor = useRef(0);
  const readSequence = useRef(0);
  const appliedRead = useRef(0);
  const removedFiles = useRef(new Set<string>());
  const attachmentControllers = useRef(new Map<string, AbortController>());
  const liveRequest = useRef<AbortController | null>(null);
  useEffect(() => () => liveRequest.current?.abort(), []);
  const router = useRouter();
  const threadPath = (id: string) => `${prefix}/threads/${id}`;
  const pendingAudio = thread?.sources.some(source => source.status === "processing");

  const readThread = useCallback(async (id: string, initialize = false) => {
    const sequence = ++readSequence.current;
    const { data: snapshot } = await api<Thread>(`${prefix}/threads/${id}`);
    if (active.current !== id || snapshot.cursor < cursor.current || sequence < appliedRead.current) return;
    appliedRead.current = sequence;
    cursor.current = snapshot.cursor;
    setThread(snapshot);
    if (initialize) setSelected(snapshot.selectedSourceIds);
  }, [prefix]);
  const audioThread = thread?.id;
  useEffect(() => {
    if (!open || !pendingAudio || !audioThread) return;
    const timer = window.setInterval(() => { void readThread(audioThread).catch(() => undefined); }, 2200);
    return () => window.clearInterval(timer);
  }, [audioThread, open, pendingAudio, readThread]);
  const selectThread = useCallback(async (id: string) => {
    active.current = id;
    cursor.current = 0;
    setThread(null);
    setSelected([]);
    setPlanContext(null);
    setLive(null);
    setFiles([]);
    setUnsure(null);
    setDeleteReview(false);
    setError("");
    follow.current = true;
    if (expanded) {
      const url = new URL(window.location.href);
      url.searchParams.set("thread", id);
      window.history.replaceState(null, "", url);
    }
    await readThread(id, true);
  }, [expanded, readThread]);
  const loadHistory = useCallback(async (after?: HistoryItem) => {
    const query = after ? "?" + new URLSearchParams({ before: after.updatedAt, id: after.id }) : "";
    const { data: page } = await api<HistoryPage>(`${prefix}/threads${query}`);
    setThreads(current => after ? { items: [...current.items, ...page.items], more: page.more } : page);
    return page.items;
  }, [prefix]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const params = new URLSearchParams(window.location.search);
    async function restore() {
      setLoading(true);
      try {
        const recent = await loadHistory();
        if (!alive || active.current) return;
        const requested = params.get("thread");
        const target = requested && /^[\da-f-]{36}$/i.test(requested) ? requested : recent[0]?.id;
        if (target) {
          try { await selectThread(target); }
          catch (error) {
            if (!(error instanceof ApiError) || error.status !== 404) throw error;
            active.current = "";
            if (recent[0] && recent[0].id !== target) await selectThread(recent[0].id);
          }
        }
      } catch (error) {
        if (alive) setError(failureMessage(error));
      } finally {
        if (alive) setLoading(false);
      }
    }
    void restore();
    return () => { alive = false; };
  }, [open, loadHistory, selectThread]);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("cowriter") !== "1") return;
    const item = data.content.find(study => study.slotId === params.get("slot"));
    if (!item) return;
    setOpen(true);
    setStudyId(item.id);
    const key = `rooted:cowriter-draft:${data.church.id}:${item.slotId}`;
    try {
      const text = sessionStorage.getItem(key);
      if (text) { setDraft(text); sessionStorage.removeItem(key); }
    } catch { /* Optional Studio handoff. */ }
  }, [data.church.id, data.content]);
  useEffect(() => {
    function handoff(event: Event) {
      const detail = (event as CustomEvent<{ task?: string; selectedStudyId?: string; workflow?: { id: string } }>).detail;
      if (detail?.workflow) {
        router.push(`/cowriter?church=${data.church.id}&workflow=${detail.workflow.id}`);
        return;
      }
      if (detail?.task) setDraft(detail.task);
      if (detail?.selectedStudyId) { setStudyId(detail.selectedStudyId); setBlock(null); }
      setOpen(true);
      requestAnimationFrame(() => composer.current?.focus());
    }
    function sectionContext(event: Event) {
      const detail = (event as CustomEvent<{ studyId: string; id: string; title: string }>).detail;
      if (!detail?.studyId || !detail.id) return;
      setStudyId(detail.studyId);
      setBlock({ id: detail.id, title: detail.title });
      setOpen(true);
      requestAnimationFrame(() => composer.current?.focus());
    }
    window.addEventListener("rooted:plan-studies", handoff);
    window.addEventListener("rooted:block-context", sectionContext);
    return () => {
      window.removeEventListener("rooted:plan-studies", handoff);
      window.removeEventListener("rooted:block-context", sectionContext);
    };
  }, [data.church.id, router]);

  const threadId = thread?.id;
  useEffect(() => {
    if (!open || !threadId) return;
    let alive = true;
    function refresh() {
      return readThread(threadId!).catch(error => {
        if (!alive) return;
        if (error instanceof ApiError && [401, 403, 404].includes(error.status)) {
          active.current = "";
          setThread(null);
          setSelected([]);
          setError("This conversation is no longer available.");
        }
      });
    }
    if (!usePolling && typeof EventSource !== "undefined") {
      const eventSource = new EventSource(`/api/v1${prefix}/threads/${threadId}/stream?after=${cursor.current}`);
      eventSource.onmessage = () => { void refresh(); };
      eventSource.onerror = () => { eventSource.close(); setUsePolling(true); void refresh(); };
      return () => { alive = false; eventSource.close(); };
    }
    let inFlight = false;
    let checks = 0;
    const poll = window.setInterval(async () => {
      if (inFlight || document.visibilityState === "hidden") return;
      inFlight = true;
      try {
        const { data: updates } = await api<{ events: unknown[] }>(`${prefix}/threads/${threadId}/events?after=${cursor.current}`);
        if (alive && (updates.events.length || ++checks % 10 === 0)) await refresh();
      } catch { await refresh(); }
      finally { inFlight = false; }
    }, 2500);
    return () => { alive = false; window.clearInterval(poll); };
  }, [open, prefix, readThread, threadId, usePolling]);
  useEffect(() => {
    if (open) composer.current?.focus();
  }, [open]);
  useEffect(() => {
    if (follow.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [thread?.cursor, live?.text, open]);

  async function ensureThread() {
    if (loadingThread.current) return loadingThread.current;
    if (active.current) return active.current;
    const pending = (async () => {
      const { data: created } = await api<{ id: string }>(prefix + "/threads", { method: "POST", csrf: session.csrfToken });
      active.current = created.id;
      cursor.current = 0;
      if (expanded) {
        const url = new URL(window.location.href);
        url.searchParams.set("thread", created.id);
        window.history.replaceState(null, "", url);
      }
      await readThread(created.id);
      return created.id;
    })();
    loadingThread.current = pending;
    try { return await pending; }
    finally { loadingThread.current = null; }
  }
  async function send(input: TurnInput) {
    if (sending) return;
    setSending(true);
    setError("");
    follow.current = true;
    const controller = new AbortController();
    liveRequest.current = controller;
    try {
      const id = await ensureThread();
      const path = threadPath(id) + "/turns";
      const options = { method: "POST", csrf: session.csrfToken, body: input, key: input.id, signal: controller.signal };
      let accepted: Turn | undefined;
      if (textStreaming) {
        try {
          const response = await apiResponse(path, { ...options, accept: "text/event-stream" });
          if (response.body && response.headers.get("content-type")?.includes("text/event-stream")) {
            for await (const data of sseData(response.body)) {
              if (active.current !== id) break;
              const event = JSON.parse(data);
              if (event.type === "admitted" && event.id === input.id) {
                setLive({ id: input.id, task: input.text, text: "" });
                setDraft(current => current.trim() === input.text ? "" : current);
              }
              if (event.type === "advice" && typeof event.text === "string" && event.text.length <= 4000) {
                setLive(current => current?.id === input.id ? { ...current, text: event.text } : current);
              }
              if (event.type === "recovering" && event.id === input.id) setLive({ id: input.id, task: input.text, text: "", recovering: true });
              if (event.type === "checking" && event.id === input.id) setLive(current => current ? { ...current, checking: true } : current);
              if (event.type === "settled" && event.turn?.id === input.id) accepted = event.turn as Turn;
            }
          } else accepted = await response.json() as Turn;
        } catch (error) {
          if (controller.signal.aborted || error instanceof ApiError && error.status < 500) throw error;
        }
        if (!accepted) setLive(null);
      }
      // The same admission ID can only recover the original turn after a broken stream.
      if (!accepted) accepted = (await api<Turn>(path, options)).data;
      if (active.current !== id) return;
      setUnsure(null);
      setDraft(current => current.trim() === input.text ? "" : current);
      const artifact = accepted.result?.artifact;
      if (accepted.result?.effectState === "committed" && artifact?.kind === "revision.diff.v1") window.dispatchEvent(new Event("rooted:workspace-refresh"));
      if (artifact?.kind === "plan.v1") setPlanContext(current => current ? { id: accepted.id, title: artifact.plan.title } : current);
      await readThread(id);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (!(error instanceof ApiError) || error.status >= 500) setUnsure(input);
      setError(failureMessage(error));
      if (active.current) void readThread(active.current).catch(() => undefined);
    } finally {
      if (liveRequest.current === controller) liveRequest.current = null;
      setLive(current => current?.id === input.id ? null : current);
      setSending(false);
    }
  }
  const running = thread?.turns.find(turn => turn.state === "running");
  const lastPlan = [...thread?.turns ?? []].reverse().find(turn => turn.result?.artifact?.kind === "plan.v1")?.result?.artifact;
  const pendingFile = files.some(item => item.state === "reading");
  const suggestedVideo = nativeSources ? youtubeLink(draft) : "";
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.trim() || sending || running || loading || unsure || pendingFile) return;
    void send({ id: crypto.randomUUID(), text: draft.trim(), sourceIds: selected,
      ...(studyId ? { studyId, ...(block ? { blockId: block.id } : {}) } : {}),
      ...(planContext ? { planId: planContext.id } : {}) });
  }
  async function attachment(item: PendingFile) {
    setFiles(current => [...current.filter(file => file.id !== item.id), { ...item, state: "reading" }]);
    const controller = new AbortController();
    attachmentControllers.current.set(item.id, controller);
    try {
      const image = vision && /\.(?:png|jpe?g|webp)$/i.test(item.file.name);
      const recording = audio && /\.wav$/i.test(item.file.name);
      const clip = visualDerivatives && /\.(?:mp4|webm)$/i.test(item.file.name);
      if ((image || recording) && item.file.size > 3_000_000) throw new Error("Choose a file up to 3 MB.");
      const extracted = image || recording ? await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("This image could not be read."));
        reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
        reader.readAsDataURL(item.file);
      }) : clip ? await extractVideoFrames(item.file, controller.signal, audio)
        : await extractConversationFile(item.file, visualDerivatives, controller.signal, ocr);
      if (removedFiles.current.has(item.id)) return;
      const id = await ensureThread();
      if (removedFiles.current.has(item.id)) return;
      const name = item.file.name.slice(0, 135);
      const saved: string[] = [];
      async function store(path: string, body: SourceInput | { id: string; name: string; bytes: string; anchor?: unknown; videoAudio?: true }) {
        if (controller.signal.aborted || active.current !== id) return;
        await api<Source>(threadPath(id) + path, { method: "POST", csrf: session.csrfToken, body, key: body.id, signal: controller.signal });
        saved.push(body.id);
      }
      if (typeof extracted === "string") await store(recording ? "/audio-sources" : "/images", { id: item.id, name, bytes: extracted });
      else {
        if (extracted.text) await store("/sources", { ...extracted.text, id: item.id });
        for (const [index, derived] of extracted.images.entries()) {
          const slot = (Number.parseInt(item.id.slice(-1), 16) ^ (index + 1)).toString(16);
          const label = derived.anchor.kind === "scanned_page" ? `page ${derived.anchor.page}` : `${(derived.anchor.atMs / 1000).toFixed(1)}s`;
          await store("/images", { ...derived, id: item.id.slice(0, -1) + slot, name: `${name} · ${label}` });
        }
        if (extracted.audio) await store("/audio-sources", {
          id: item.id, name: `${name} · Audio track`, bytes: extracted.audio, videoAudio: true,
        });
        if (extracted.audioUnavailable) setError("I could read the video frames. The browser couldn’t extract a supported audio track. You can attach a short WAV clip or authorized transcript.");
      }
      if (removedFiles.current.has(item.id) || active.current !== id) return;
      setSelected(current => [...new Set([...current, ...saved])].slice(0, 5));
      await readThread(id);
      setFiles(current => current.filter(file => file.id !== item.id));
    } catch (error) {
      setFiles(current => current.map(file => file.id === item.id ? { ...file, state: "failed", error: error instanceof Error ? error.message : failureMessage(error) } : file));
    } finally {
      removedFiles.current.delete(item.id);
      attachmentControllers.current.delete(item.id);
    }
  }
  function addFiles(list: FileList) {
    if (loading || sending || pendingFile) return;
    const incoming = [...list];
    if (selected.length + incoming.length > 5) { setError("You can use up to five sources per message."); return; }
    setError("");
    for (const file of incoming) void attachment({ id: crypto.randomUUID(), file, state: "reading" });
  }
  async function turnAction(turn: Pick<Turn, "id">, action: "confirm" | "cancel" | "dismiss", digest?: string, sourceUseConfirmed = false) {
    if (!thread) return;
    setError("");
    try {
      await api(threadPath(thread.id) + `/turns/${turn.id}/${action}`, {
        method: "POST", csrf: session.csrfToken, ...(digest ? { body: { confirmed: true, digest, ...(sourceUseConfirmed ? { sourceUseConfirmed: true } : {}) } } : {}),
      });
      await readThread(thread.id);
      if (action === "confirm") window.dispatchEvent(new Event("rooted:workspace-refresh"));
    } catch (error) { setError(failureMessage(error)); }
  }
  async function attachNative(kind: "sermon" | "youtube", nativeId: string) {
    if (selected.length >= 5 || !nativeId) return;
    try {
      const id = await ensureThread();
      const existing = thread?.sources.find(source => source.kind === kind && source.nativeId === nativeId);
      if (existing) {
        setSelected(current => [...new Set([...current, existing.id])].slice(0, 5));
        return;
      }
      const { data: source } = await api<Source>(threadPath(id) + "/native-sources", {
        method: "POST", csrf: session.csrfToken,
        body: { id: crypto.randomUUID(), kind, nativeId },
      });
      if (active.current !== id) return;
      setSelected(current => [...new Set([...current, source.id])].slice(0, 5));
      await readThread(id);
    } catch (error) { setError(failureMessage(error)); }
  }
  async function attachWebsite() {
    if (!webUrl.trim() || selected.length >= 5 || webPending) return;
    setWebPending(true);
    setError("");
    try {
      const id = await ensureThread();
      const { data: source } = await api<Source>(threadPath(id) + "/website-sources", {
        method: "POST", csrf: session.csrfToken,
        body: { id: crypto.randomUUID(), url: webUrl.trim() },
      });
      if (active.current !== id) return;
      setSelected(current => [...current, source.id].slice(0, 5));
      setWebUrl("");
      setSourcePicker(null);
      await readThread(id);
    } catch (error) { setError(failureMessage(error)); }
    finally { setWebPending(false); }
  }
  async function batchAction(turn: Turn, action: "cancel" | "retry") {
    if (!thread) return;
    setError("");
    try {
      await api(threadPath(thread.id) + `/turns/${turn.id}/batch/${action}`, { method: "POST", csrf: session.csrfToken });
      await readThread(thread.id);
    } catch (error) { setError(failureMessage(error)); }
  }
  async function retryTurn(turn: Turn, regenerate = false) {
    if (!thread) return;
    try {
      const { data: input } = await api<TurnInput>(threadPath(thread.id) + `/turns/${turn.id}/retry-input`);
      await send({ ...input, id: crypto.randomUUID(), ...(regenerate ? { regenerateOf: turn.id } : { retryOf: turn.id }) });
    } catch (error) { setError(failureMessage(error)); }
  }
  async function loadOlder() {
    const first = thread?.turns[0];
    if (!thread || !first) return;
    try {
      const { data: older } = await api<Thread>(threadPath(thread.id) + `?before=${first.ordinal}`);
      follow.current = false;
      const height = log.current?.scrollHeight ?? 0;
      setThread(current => current?.id === older.id ? { ...current, more: older.more, turns: [...older.turns, ...current.turns.filter(turn => turn.ordinal >= first.ordinal)] } : current);
      requestAnimationFrame(() => { if (log.current) log.current.scrollTop += log.current.scrollHeight - height; });
    } catch (error) { setError(failureMessage(error)); }
  }
  function close() {
    setOpen(false);
    requestAnimationFrame(() => launcher.current?.focus());
  }
  function reset() {
    active.current = "";
    cursor.current = 0;
    setThread(null);
    setSelected([]);
    setStudyId("");
    setBlock(null);
    setPlanContext(null);
    setFiles([]);
    setUnsure(null);
    setError("");
    setDraft("");
    setDeleteReview(false);
    setHistoryOpen(false);
    if (expanded) {
      const url = new URL(window.location.href);
      url.searchParams.delete("thread");
      window.history.replaceState(null, "", url);
    }
    composer.current?.focus();
  }
  async function deleteThread() {
    if (!thread) return;
    try {
      await api(threadPath(thread.id), { method: "DELETE", csrf: session.csrfToken });
      reset();
      await loadHistory();
    } catch (error) { setError(failureMessage(error)); }
  }
  const selectedStudy = data.content.find(study => study.id === studyId);
  const latestReviewable = thread?.turns.findLast(turn => turn.state === "completed" || turn.state === "running");
  if (!open) return <button ref={launcher} className="primary cwv2-launcher" type="button" onClick={() => setOpen(true)}>Study Co-Writer</button>;
  return <section className={`cwv2 ${expanded ? "cwv2-expanded" : "cwv2-panel"}`} aria-label="Study Co-Writer"
    onKeyDown={event => { if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
      if (sourceMenu || sourcePicker) { setSourceMenu(false); setSourcePicker(null); plus.current?.focus(); }
      else if (!expanded) close(); }}>
    <header className="cwv2-header">
      <div>{expanded ? <h1>Study Co-Writer</h1> : <h2>Study Co-Writer</h2>}<small>{data.church.name}</small></div>
      <div className="actions">
        <button type="button" aria-label="History" title="Conversation history" className="cwv2-icon" aria-expanded={historyOpen} onClick={() => {
          setHistoryOpen(value => !value);
          if (!historyOpen) {
            void loadHistory().catch(error => setError(failureMessage(error)));
            void api<{ items: typeof legacy }>(prefix + "/legacy-workflows").then(result => setLegacy(result.data.items)).catch(() => undefined);
          }
        }}>&#8634;</button>
        <button type="button" className="cwv2-icon" aria-label="New chat" title="New conversation" onClick={reset} disabled={sending || loading || pendingFile}>+</button>
        {expanded ? <Link className="cwv2-icon" aria-label="Return to Study Studio" title="Return to Study Studio"
          href={`/studies?church=${data.church.id}${threadId ? "&thread=" + threadId : ""}`}>&#8601;</Link>
          : <><Link className="cwv2-icon" aria-label="Expand" title="Expand conversation" href={`/cowriter?church=${data.church.id}${threadId ? "&thread=" + threadId : ""}`}>&#8599;</Link><button type="button" className="cwv2-icon" title="Close" aria-label="Close Study Co-Writer" onClick={close}>×</button></>}
      </div>
    </header>
    {historyOpen && <nav className="cwv2-history" aria-label="Private conversation history">
      <ul>{threads.items.map(item => <li key={item.id}><button type="button" aria-current={item.id === threadId ? "true" : undefined} disabled={sending || pendingFile}
        onClick={() => { setHistoryOpen(false); void selectThread(item.id).then(() => composer.current?.focus()).catch(error => setError(failureMessage(error))); }}>{new Date(item.updatedAt).toLocaleString()}</button></li>)}</ul>
      {!threads.items.length && <p>No saved conversations yet.</p>}
      {threads.more && <button type="button" onClick={() => void loadHistory(threads.items.at(-1)).catch(error => setError(failureMessage(error)))}>Older conversations</button>}
      {thread && (!deleteReview ? <button type="button" onClick={() => setDeleteReview(true)}>Delete this conversation</button>
        : <p>Delete this private conversation and its sources? <button type="button" onClick={() => void deleteThread()} disabled={pendingFile}>Confirm deletion</button> <button type="button" onClick={() => setDeleteReview(false)}>Keep conversation</button></p>)}
      {legacy.length > 0 && <><h3>Earlier study workflows</h3><ul>{legacy.map(item => <li key={item.id}><Link href={`/cowriter?church=${data.church.id}&workflow=${item.id}`}>
        {item.title ?? new Date(item.updatedAt).toLocaleString()}</Link></li>)}</ul></>}
    </nav>}
    <div className="cwv2-body"><div className="cwv2-conversation">
      <div aria-label="Conversation" ref={log} className="cwv2-log" onScroll={() => {
        const node = log.current;
        if (node) follow.current = node.scrollHeight - node.scrollTop - node.clientHeight < 64;
      }} onDragOver={event => { if (event.dataTransfer.types.includes("Files")) event.preventDefault(); }}
        onDrop={event => { event.preventDefault(); addFiles(event.dataTransfer.files); }}>
        {loading && <p role="status">Loading your conversation…</p>}
        {thread?.more && <button type="button" onClick={() => void loadOlder()}>Load earlier messages</button>}
        {!loading && !thread?.turns.length && <section><h3>What would you like to work on?</h3>
          <p>Explore Scripture, think through a teaching idea, or develop a study plan.</p>
          <div className="actions">{["Help me explore a passage", "Let’s plan a week of studies"].map(text =>
            <button type="button" key={text} onClick={() => { setDraft(text); composer.current?.focus(); }}>{text}</button>)}</div></section>}
        {workflow && workflow.id === workflowId && <section aria-label="Saved study workflow">
          <h3>{workflow.plan?.theme ?? "Saved study workflow"}</h3>
          {workflow.mapping.length ? <ul>{workflow.mapping.map(study => <li key={study.slotId}>
            <Link href={`/studies?church=${data.church.id}&slot=${study.slotId}`}>Open {study.date} in Study Studio</Link>
          </li>)}</ul> : <p>This workflow has no saved studies yet.</p>}
          {workflow.plan?.days.length ? <ul>{workflow.plan.days.map(day => <li key={day.date}>{day.date} · {day.title}</li>)}</ul> : null}
        </section>}
        {thread?.turns.map(turn => <article key={turn.id} aria-label="Conversation turn">
          <div className="cwv2-message cwv2-user"><strong className="sr-only">You</strong><p>{turn.text}</p></div>
          {turn.result && <div className="cwv2-message"><strong className="cwv2-identity">Study Co-Writer</strong><SafeText text={turn.result.text} />
            <button className="cwv2-action" type="button" onClick={() => void navigator.clipboard.writeText(turn.result!.text).catch(() => setError("I couldn’t copy the reply."))}>Copy</button>
            {turn.result.status === "succeeded" && turn.result.effectState === "none" && !turn.result.artifact && turn.id === thread.turns.at(-1)?.id &&
              <button className="cwv2-action" type="button" disabled={sending || Boolean(running)} onClick={() => void retryTurn(turn, true)}>Regenerate</button>}
            {turn.result.alternativeDates?.length ? <div className="actions" aria-label="Available dates">
              {turn.result.alternativeDates.map(date => <button key={date} type="button" onClick={() => {
                setDraft(`Please preview moving the same study to ${date}.`); composer.current?.focus();
              }}>{date}</button>)}
            </div> : null}
            {(() => {
              const citations = turn.result.citations.filter(citation => citation.label?.trim() || citation.locator?.trim() || citation.quote?.trim());
              if (!citations.length) return null;
              return <details><summary>References and attached evidence</summary><ul>{citations.map((citation, index) =>
                <li key={index}>
                  {citation.kind === "study" && citation.slotId
                    ? <Link href={`/studies?church=${data.church.id}&slot=${citation.slotId}`}>{citation.label || "Study"} </Link>
                    : citation.label?.trim() && <strong>{citation.label}</strong>}
                  {citation.locator?.trim() && <>{citation.label?.trim() ? " · " : ""}{citation.locator}</>}
                  {citation.quote?.trim() && <blockquote>{citation.quote}</blockquote>}
                </li>)}</ul></details>;
            })()}
            {turn.result.artifact?.kind === "plan.v1" && (() => {
              const artifact = turn.result.artifact;
              return <><PlanPreview artifact={artifact} />
                <button type="button" onClick={() => { setPlanContext({ id: turn.id, title: artifact.plan.title }); composer.current?.focus(); }}>Use this plan</button></>;
            })()}
            {turn.result.artifact?.kind === "draft.batch.v1" && (() => {
              const artifact = turn.result.artifact;
              return <section aria-label="Private study drafts">
                <PlanPreview artifact={{ kind: "plan.v1", plan: artifact.plan }} />
                <p>Private draft dates use {artifact.localTime} ({artifact.timeZone}) on the study calendar. This won’t schedule publication.</p>
                <p>{artifact.sourceNames.join(", ")}</p>
                {!artifact.receipt && turn.id === thread.turns.at(-1)?.id && <div>
                  {!artifact.grounding && <label><input type="checkbox" checked={draftRights === artifact.digest}
                    onChange={event => setDraftRights(event.target.checked ? artifact.digest : "")} /> I reviewed these notes and have permission to use them in these private drafts.</label>}
                  <button type="button" className="primary" disabled={!artifact.grounding && draftRights !== artifact.digest}
                    onClick={() => void turnAction(turn, "confirm", artifact.digest, !artifact.grounding)}>Confirm private draft creation</button>
                </div>}
                {artifact.progress && <ul>{artifact.progress.days.map(day => <li key={day.date}>{day.date} · {day.state}
                  {day.slotId && <Link href={`/studies?church=${data.church.id}&slot=${day.slotId}`}>Open draft in Study Studio</Link>}</li>)}</ul>}
                {artifact.receipt && <div className="actions">
                  {(!artifact.progress || ["queued", "generating"].includes(artifact.progress.state)) &&
                    <button type="button" onClick={() => void batchAction(turn, "cancel")}>Cancel draft generation</button>}
                  {artifact.progress?.canRetry &&
                    <button type="button" onClick={() => void batchAction(turn, "retry")}>Retry eligible drafts</button>}
                  <Link href={`/cowriter?church=${data.church.id}&workflow=${artifact.receipt.workflowId}`}>Open workflow</Link>
                </div>}
              </section>;
            })()}
            {turn.result.artifact?.kind === "revision.diff.v1" && <section className="cwv2-artifact" aria-label="Proposed section revision">
              <h3>{turn.result.artifact.studyTitle} · {turn.result.artifact.section}</h3>
              {turn.result.artifact.changes ? <>
                <ul>{turn.result.artifact.changes.map((change, index) => <li key={index}>
                  <details><summary>{change.label}</summary>
                    {change.before !== undefined && <><h4>Before</h4><SafeText text={change.before} /></>}
                    {change.after !== undefined && <><h4>After</h4><SafeText text={change.after} /></>}
                  </details>
                </li>)}</ul>
                {turn.result.artifact.baseRevisionId && <details><summary>Base revision</summary><code>{turn.result.artifact.baseRevisionId}</code></details>}
              </> : <details><summary>Compare current and proposed text</summary><h4>Current text</h4><SafeText text={turn.result.artifact.before} /><h4>Proposed text</h4><SafeText text={turn.result.artifact.after} /></details>}
              <p>{turn.result.artifact.receipt ? "Saved as a private draft revision." : turn.result.artifact.changes ? "Apply these changes together as one private revision." : "This revision changes only the section shown above."}</p>
              {!turn.result.artifact.receipt && turn.id === latestReviewable?.id && <div className="actions">
                <button type="button" className="primary"
                  onClick={() => { const artifact = turn.result?.artifact; if (artifact?.kind === "revision.diff.v1") void turnAction(turn, "confirm", artifact.digest); }}>Apply revision</button>
                <button type="button" onClick={() => { setDraft("Refine this proposal: "); composer.current?.focus(); }}>Refine</button>
                <button type="button" onClick={() => void turnAction(turn, "dismiss")}>Dismiss</button>
              </div>}
            </section>}
            {turn.result.artifact?.kind === "draft.blank.v1" && (() => {
              const artifact = turn.result.artifact;
              return <section className="cwv2-artifact" aria-label="Blank private study drafts">
                <h3>Blank private study drafts</h3>
                <ul>{artifact.days.map(day => {
                  const draft = artifact.receipt?.drafts.find(item => item.date === day.date);
                  return <li key={day.date}>{draft
                    ? <Link href={`/studies?church=${data.church.id}&slot=${draft.slotId}`}>Open the {day.date} draft</Link>
                    : <>{day.date} · {day.time} ({day.zone}) · {day.seriesTitle}</>}</li>;
                })}</ul>
                {!artifact.receipt && turn.id === latestReviewable?.id && <button type="button" className="primary"
                  onClick={() => void turnAction(turn, "confirm", artifact.digest)}>Create blank drafts</button>}
              </section>;
            })()}
            {turn.result.artifact?.kind === "image.task.v1" && (() => {
              const artifact = turn.result.artifact;
              return <section className="cwv2-artifact" aria-label="Study image request">
                <h3>{artifact.studyTitle} · Image candidate</h3>
                <SafeText text={artifact.prompt} />
                {artifact.receipt ? <Link href={`/studies?church=${data.church.id}&slot=${artifact.slotId}`}>Follow image progress in Study Studio</Link>
                  : turn.id === thread.turns.at(-1)?.id && <button type="button" className="primary"
                    onClick={() => void turnAction(turn, "confirm", artifact.digest)}>Generate private image</button>}
              </section>;
            })()}
            {turn.result.artifact?.kind === "review.request.v1" && (() => {
              const artifact = turn.result.artifact;
              return <section aria-label="Review request">
                <h3>{artifact.studyTitle}</h3>
                <p>Reviewer: {artifact.approverName} · Revision {artifact.revisionId}</p>
                {artifact.note && <p>{artifact.note}</p>}
                {!artifact.receipt && turn.id === thread.turns.at(-1)?.id && <button type="button" className="primary"
                  onClick={() => void turnAction(turn, "confirm", artifact.digest)}>Send review request</button>}
              </section>;
            })()}
            {turn.result.artifact?.kind === "group.assignment.v1" && (() => {
              const artifact = turn.result.artifact;
              return <section aria-label="Group assignment">
                <h3>{artifact.studyTitle}</h3>
                <p>{artifact.groupName} · Revision {artifact.revisionId}</p>
                {!artifact.receipt && turn.id === thread.turns.at(-1)?.id && <button type="button" className="primary"
                  onClick={() => void turnAction(turn, "confirm", artifact.digest)}>Confirm group assignment</button>}
              </section>;
            })()}
            {turn.result.artifact?.kind === "publication.proposal.v1" && (() => {
              const artifact = turn.result.artifact;
              return <section aria-label="Proposed publication">
                <h3>{artifact.studyTitle}</h3>
                <p>{artifact.audience} · Revision {artifact.revisionId}</p>
                <p>{artifact.mode === "now" ? "Publish upon confirmation" : `${artifact.localDate} at ${artifact.localTime} (${artifact.timeZone})`}</p>
                {!artifact.receipt && turn.id === thread.turns.at(-1)?.id && <button type="button" className="primary"
                  onClick={() => void turnAction(turn, "confirm", artifact.digest)}>{artifact.mode === "now" ? "Publish approved revision" : "Confirm publication schedule"}</button>}
              </section>;
            })()}
            {turn.result.artifact?.kind === "video.clip.v1" && <section aria-label="Suggested video segment">
              <h3>{turn.result.artifact.title}</h3>
              <p>Placement suggestion · {turn.result.artifact.placement}</p>
              <p>{turn.result.artifact.rationale}</p>
              <StudyVideoPlayer draftPreview videoId={turn.result.artifact.videoId} title={turn.result.artifact.title}
                startSeconds={turn.result.artifact.startSeconds} endSeconds={turn.result.artifact.endSeconds} />
            </section>}
            {turn.result.artifact?.kind === "calendar.proposal.v1" && <section aria-label="Proposed date change">
              <p>{turn.result.artifact.from} → {turn.result.artifact.to} · {turn.result.artifact.localTime} ({turn.result.artifact.timeZone})</p>
              {!turn.result.artifact.receipt && turn.id === thread.turns.at(-1)?.id && <button type="button" className="primary"
                onClick={() => { const artifact = turn.result?.artifact; if (artifact?.kind === "calendar.proposal.v1") void turnAction(turn, "confirm", artifact.digest); }}>Confirm date change</button>}
            </section>}
          </div>}
          {turn.state === "running" && live?.id !== turn.id && <p><button type="button" onClick={() => void turnAction(turn, "cancel")}>Cancel reply</button></p>}
          {["failed", "interrupted", "canceled"].includes(turn.state) && <p>
            {turn.state === "interrupted" ? "Reply interrupted. " : turn.state === "canceled" ? "Reply canceled. " : ""}
            <button type="button" disabled={Boolean(sending || running || unsure)} onClick={() => void retryTurn(turn)}>Retry this message</button>
          </p>}
        </article>)}
        {live && (!thread?.turns.some(turn => turn.id === live.id && turn.state !== "running")) &&
          <article aria-label="Live assistant reply">
            {!thread?.turns.some(turn => turn.id === live.id) && <div className="cwv2-message cwv2-user"><p>{live.task}</p></div>}
            <div className="cwv2-message">
              <small>{live.recovering && !live.text ? "Reconnecting to finish your reply" : live.checking && !live.text ? "Checking the details" : "Study Co-Writer"}</small>
              {live.text && <SafeText text={live.text} />}
              <button type="button" onClick={() => void turnAction(live, "cancel")}>Cancel reply</button>
            </div>
          </article>}
      </div>
      <div className="sr-only" role="status">{running || sending ? "Preparing a reply." : thread?.turns.at(-1)?.result ? "A reply from Study Co-Writer is available." : ""}</div>
      {error && <p className="cwv2-error" role="alert">{error}</p>}
      <form className="cwv2-composer" onSubmit={submit}>
        {(selectedStudy || planContext || selected.length > 0 || files.length > 0) && <ul className="cwv2-chips" aria-label="Current context">
          {selectedStudy && <li>{String(selectedStudy.head?.payload.title ?? "Selected study")} <button type="button" onClick={() => { setStudyId(""); setBlock(null); }}>Remove study</button></li>}
          {block && <li>{block.title} <button type="button" onClick={() => setBlock(null)}>Remove section</button></li>}
          {planContext && <li>{planContext.title} <button type="button" onClick={() => setPlanContext(null)}>Remove plan</button></li>}
          {thread?.sources.filter(source => selected.includes(source.id)).map(source => <li key={source.id}>
            {source.kind === "image" && source.status === "ready" && <img className="cwv2-image" alt="" width="40" height="40" src={`/api/v1${threadPath(thread.id)}/images/${source.id}`} />}
            {source.name} · {source.status === "processing" ? (source.kind === "audio" ? "Transcribing" : "Reading text") : source.status === "partial" ? (source.kind === "image" ? "Partial evidence" : "Partial text") : source.status === "unavailable" ? "Evidence unavailable" : source.detail ?? (source.kind === "image" ? "Available for vision" : "Evidence ready")}
            <button type="button" aria-label={`Remove ${source.name} from message`} onClick={() => setSelected(current => current.filter(id => id !== source.id))}>×</button></li>)}
          {files.map(item => <li key={item.id} role={item.state === "failed" ? "alert" : "status"}>{item.file.name} · {item.error ?? "Reading file…"}
            {item.state === "failed" && <button type="button" onClick={() => void attachment(item)}>Retry file</button>}
            <button type="button" aria-label={`Remove ${item.file.name}`} onClick={() => {
              if (item.state === "reading") {
                removedFiles.current.add(item.id);
                attachmentControllers.current.get(item.id)?.abort();
              }
              setFiles(current => current.filter(file => file.id !== item.id));
            }}>×</button></li>)}
        </ul>}
        <input ref={fileInput} type="file" hidden multiple onChange={event => {
          if (event.currentTarget.files) addFiles(event.currentTarget.files);
          event.currentTarget.value = "";
        }} />
        <label className="sr-only" htmlFor="cwv2-message">Message Study Co-Writer</label>
        <textarea id="cwv2-message" ref={composer} value={draft} maxLength={3000} onChange={event => setDraft(event.target.value)} placeholder="Message Study Co-Writer"
          onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !matchMedia("(pointer: coarse)").matches && !event.nativeEvent.isComposing && event.keyCode !== 229) {
            event.preventDefault(); event.currentTarget.form?.requestSubmit();
          } }} />
        <div className="cwv2-composer-actions">
          <div ref={contextMenu} className="cwv2-source-anchor">
            <button ref={plus} type="button" className="cwv2-icon" aria-label="Add attachments or context" title="Add attachments or context"
              aria-expanded={sourceMenu || Boolean(sourcePicker)} onClick={() => {
                setSourceMenu(value => !value && !sourcePicker);
                setSourcePicker(null);
              }}>+</button>
            {sourceMenu && <div className="cwv2-popover" role="group" aria-label="Attachment options">
              {[
                ...(vision ? [{ label: "Photos and images", icon: "▧", accept: ".jpg,.jpeg,.png,.webp" }] : []),
                { label: "Documents and files", icon: "▤", accept: ".txt,.md,.pdf,.docx,.pptx" },
                ...(visualDerivatives ? [{ label: "Upload video", icon: "▷", accept: ".mp4,.webm" }] : []),
                ...(audio ? [{ label: "Upload audio recording", icon: "♪", accept: ".wav" }] : []),
              ].map(item => <button key={item.label} type="button" disabled={pendingFile || selected.length >= 5}
                onClick={() => {
                  setSourceMenu(false);
                  if (fileInput.current) { fileInput.current.accept = item.accept; fileInput.current.click(); }
                }}><span aria-hidden="true">{item.icon}</span>{item.label}</button>)}
              {([
                ...(nativeSources ? [["youtube", "▶", "Add YouTube link"], ["sermon", "♪", "Choose a reviewed sermon"]] : []),
                ...(website ? [["website", "↗", "Add website link"]] : []),
                ["study", "▤", "Reference a church study"], ["scripture", "✝", "Reference Scripture"],
                ...(thread?.sources.some(source => !selected.includes(source.id)) ? [["reuse", "↻", "Reuse a conversation source"]] : []),
              ] as [NonNullable<typeof sourcePicker>, string, string][]).map(([picker, icon, label]) =>
                <button key={picker} type="button" onClick={() => {
                  setSourceMenu(false); setSourcePicker(picker);
                  if (picker === "sermon") void api<{ items: typeof sermons }>(prefix + "/reviewed-sermons")
                    .then(result => setSermons(result.data.items)).catch(error => setError(failureMessage(error)));
                }}><span aria-hidden="true">{icon}</span>{label}</button>)}
            </div>}
            {sourcePicker && <div className="cwv2-popover cwv2-picker">
              {sourcePicker === "study" && <label>Church study <select autoFocus value={studyId} onChange={event => {
                setStudyId(event.target.value); setBlock(null); setSourcePicker(null); composer.current?.focus();
              }}><option value="">Choose a study</option>
                {data.content.filter(study => data.slots.some(slot => slot.id === study.slotId && slot.assigneeIds.includes(session.user.id))).map(study =>
                  <option key={study.id} value={study.id}>{String(study.head?.payload.title ?? "Untitled study")}</option>)}
              </select></label>}
              {sourcePicker === "scripture" && <><label>Scripture passage <input autoFocus value={scripture} placeholder="Psalm 23"
                maxLength={100} onChange={event => setScripture(event.target.value)} onKeyDown={event => {
                  if (event.key === "Enter") event.preventDefault();
                }} /></label><button type="button" disabled={!scripture.trim()} onClick={() => {
                  setDraft(current => [current, scripture.trim()].filter(Boolean).join(" ")); setScripture(""); setSourcePicker(null); composer.current?.focus();
                }}>Add passage to message</button></>}
              {sourcePicker === "reuse" && thread?.sources.filter(source => !selected.includes(source.id)).map(source =>
                <button key={source.id} type="button" disabled={selected.length >= 5} onClick={() => {
                  setSelected(current => [...current, source.id]); setSourcePicker(null);
                }}>{source.name}</button>)}
              {sourcePicker === "sermon" && <label>Reviewed sermon <select autoFocus defaultValue="" disabled={selected.length >= 5}
                onChange={event => { void attachNative("sermon", event.target.value); setSourcePicker(null); }}>
                <option value="">{sermons.length ? "Choose a reviewed sermon" : "No reviewed sermons available yet"}</option>
                {sermons.map(sermon => <option key={sermon.id} value={sermon.id}>{sermon.date} · {sermon.name}</option>)}
              </select></label>}
              {videoOpen && <VideoSourcePanel key={videoHint} initialUrl={videoHint} controller={video} csrf={session.csrfToken} open
                onToggle={value => { if (!value) setSourcePicker(null); }} selectionLimitReached={selected.length >= 5}
                selectedIds={thread?.sources.filter(source => selected.includes(source.id)).map(source => source.nativeId ?? "")}
                onSelect={(id, checked) => {
                  if (checked) { void attachNative("youtube", id); setSourcePicker(null); }
                  else setSelected(current => current.filter(sourceId => thread?.sources.find(source => source.id === sourceId)?.nativeId !== id));
                }} />}
              {sourcePicker === "website" && <><label>Public text or Markdown link <input autoFocus type="url" value={webUrl} maxLength={1500}
                onChange={event => setWebUrl(event.target.value)} onKeyDown={event => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); void attachWebsite(); }
                }} /></label><button type="button" disabled={!webUrl.trim() || selected.length >= 5 || webPending}
                onClick={() => void attachWebsite()}>{webPending ? "Checking link…" : "Attach text link"}</button></>}
            </div>}
          </div>
          {suggestedVideo && <button type="button" onClick={() => {
            setVideoHint(suggestedVideo); setSourceMenu(false); setSourcePicker("youtube");
          }}>Use YouTube link</button>}
          {unsure ? <button type="button" onClick={() => void send(unsure)} disabled={sending}>Recover last send</button>
            : running || live ? <button type="button" className="cwv2-icon cwv2-send" aria-label="Stop reply" title="Stop reply"
              onClick={() => void turnAction(running ?? live!, "cancel")}>■</button>
            : <button type="submit" className="cwv2-icon cwv2-send" aria-label="Send" title="Send"
              disabled={!draft.trim() || sending || loading || pendingFile}>↑</button>}
          {expanded && lastPlan?.kind === "plan.v1" && <button type="button" aria-pressed={preview} onClick={() => setPreview(value => !value)}>Plan preview</button>}
        </div>
      </form>
    </div>{expanded && preview && lastPlan?.kind === "plan.v1" && <aside className="cwv2-preview" aria-label="Current plan"><PlanPreview artifact={lastPlan} /></aside>}</div>
  </section>;
}
