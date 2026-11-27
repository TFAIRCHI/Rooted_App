"use client";

import { useState } from "react";
import { normalizedScore, type SimulationProps } from "./game-contract";
import styles from "./timeline.module.css";

type TimelineEvent = { id: string; title: string; source: string; note: string; era: string; date: string; dateSource: string; ambiguous: boolean };
const FIXTURE = "timeline-demo-v1";
const EVENTS: TimelineEvent[] = [
  { id: "creation", title: "Creation", source: "Genesis 1", note: "The biblical narrative opens with God creating the heavens and the earth.", era: "Beginnings", date: "", dateSource: "", ambiguous: false },
  { id: "flood", title: "Noah and the flood", source: "Genesis 6–9", note: "The flood narrative follows the creation accounts and precedes Abram’s call.", era: "Beginnings", date: "", dateSource: "", ambiguous: false },
  { id: "abram", title: "The call of Abram", source: "Genesis 12", note: "God calls Abram to leave his homeland, beginning the patriarchal narrative.", era: "Patriarchs", date: "", dateSource: "", ambiguous: false },
  { id: "exodus", title: "The Exodus", source: "Exodus 12–14", note: "Israel’s departure from Egypt comes after the patriarchal narratives.", era: "Deliverance", date: "", dateSource: "", ambiguous: false },
];

export function scoreTimeline(order: string[], events: TimelineEvent[]): number | null {
  if (order.length !== events.length || new Set(order).size !== events.length || order.some(id => !events.some(event => event.id === id))) return null;
  const positions = new Map(events.map((event, index) => [event.id, index]));
  let correct = 0;
  for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) if (positions.get(order[i])! < positions.get(order[j])!) correct++;
  return normalizedScore(correct, events.length * (events.length - 1) / 2);
}

function shuffle(events: TimelineEvent[], turn: number) {
  // Deterministic, reproducible demo deals; every deal contains every event once.
  const ids = events.map(event => event.id);
  const offset = turn % ids.length;
  const rotated = [...ids.slice(offset), ...ids.slice(0, offset)];
  return rotated.length === 4 ? [rotated[2], rotated[0], rotated[3], rotated[1]] : rotated.reverse();
}

function validate(events: TimelineEvent[]) {
  const errors: string[] = [];
  if (events.length < 4 || events.length > 8) errors.push("Use 4–8 events.");
  if (new Set(events.map(event => event.id.trim())).size !== events.length) errors.push("Give each event a different ID.");
  events.forEach((event, index) => {
    if (!event.id.trim() || !event.title.trim() || !event.source.trim() || !event.note.trim() || !event.era.trim()) errors.push(`Event ${index + 1}: add an ID, name, time period, Bible passage, and note.`);
    if (event.ambiguous) errors.push(`Event ${index + 1}: the order must be clear before playing.`);
    if (event.date.trim() && !event.dateSource.trim()) errors.push(`Event ${index + 1}: add a source for the date.`);
  });
  return errors;
}

function moved<T,>(items: T[], from: number, to: number): T[] {
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function TimelineSimulation({ editor = false }: SimulationProps) {
  const [events, setEvents] = useState<TimelineEvent[]>(EVENTS);
  const [draft, setDraft] = useState<TimelineEvent[]>(EVENTS.map(event => ({ ...event })));
  const [version, setVersion] = useState(FIXTURE);
  const [revision, setRevision] = useState(0);
  const [turn, setTurn] = useState(0);
  const [started, setStarted] = useState(false);
  const [order, setOrder] = useState<string[]>(shuffle(EVENTS, 0));
  const [history, setHistory] = useState<string[][]>([]);
  const [result, setResult] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [hinted, setHinted] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [dragged, setDragged] = useState<string | null>(null);
  const [editorDrag, setEditorDrag] = useState<number | null>(null);
  const [view, setView] = useState<"play" | "edit" | "order">(editor ? "edit" : "play");
  const [help, setHelp] = useState(false);
  const [helpTopic, setHelpTopic] = useState("play");
  const [editIndex, setEditIndex] = useState(0);
  const [fieldStep, setFieldStep] = useState(0);
  const [answerIndex, setAnswerIndex] = useState(0);
  const [bankChoice, setBankChoice] = useState(EVENTS[0].id);
  const locked = !started || result !== null;
  const remaining = events.filter(event => !order.includes(event.id));
  const currentDraft = draft[editIndex];
  const answer = events[answerIndex];

  function changeOrder(next: string[], announcement: string) {
    if (locked) return;
    setHistory(previous => [...previous, order]); setOrder(next); setMessage(announcement);
  }
  function restart(nextEvents = events) {
    const nextTurn = turn + 1;
    setTurn(nextTurn); setOrder(shuffle(nextEvents, nextTurn)); setResult(null); setHistory([]);
    setHinted(false); setStarted(true); setAnswerIndex(0); setMessage("Put the events in order.");
  }
  function submit() {
    const score = scoreTimeline(order, events);
    if (score === null) { setMessage("Add all events before checking."); return; }
    setResult(score); setAnswerIndex(0);
    setMessage(score === 1000 ? "All in order!" : "See the right order, one event at a time.");
  }
  function update(field: keyof TimelineEvent, value: string | boolean) {
    setDraft(previous => previous.map((event, i) => i === editIndex ? { ...event, [field]: value } : event));
    setErrors([]);
  }
  function applyDraft() {
    const issues = validate(draft); setErrors(issues);
    if (issues.length) return;
    const snapshot = draft.map(event => ({ ...event, id: event.id.trim() }));
    setEvents(snapshot); setRevision(revision + 1); setVersion(`local-preview-${revision + 1}`);
    setBankChoice(snapshot[0].id); restart(snapshot); setView("play");
  }
  function moveDraft(from: number, to: number) {
    setDraft(moved(draft, from, to)); setEditIndex(to); setMessage(`Event moved to place ${to + 1}.`);
  }
  function field(field: Exclude<keyof TimelineEvent, "ambiguous">, label: string, multiline = false) {
    return <label className={styles.field}>{label}{multiline ? <textarea value={currentDraft[field]} onChange={e => update(field, e.target.value)} /> : <input value={currentDraft[field]} onChange={e => update(field, e.target.value)} />}</label>;
  }
  const pageTitle = help ? "Help" : view === "edit" ? "Edit an event" : view === "order" ? "Set the right order" : result !== null ? "Your result" : "Timeline";

  return <section className={styles.root} aria-label="Timeline demo">
    <header className={styles.header}><div><span className={styles.eyebrow}>DEMO</span><h2>{pageTitle}</h2></div><div className={styles.headerActions}>{editor && !help && view === "play" && <button onClick={() => { setView("edit"); setMessage(""); }}>Edit</button>}<button onClick={() => { setHelp(!help); setMessage(""); }}>{help ? "Back" : "Help"}</button></div></header>
    {help ? <div className={styles.help}>
      <label className={styles.field}>Choose a topic<select value={helpTopic} onChange={e => setHelpTopic(e.target.value)}><option value="play">How to play</option><option value="score">Your score</option><option value="sources">About this demo</option><option value="editing">Editing and versions</option><option value="bank">Set an event aside</option></select></label>
      {helpTopic === "play" && <><h3>What happened first?</h3><p>Move every event from first to last. Use the arrow buttons or drag a card onto another place. On a phone, first is at the top.</p><p>Undo takes back your last move. Check order ends your turn. Try again starts a new turn.</p><button disabled={locked} onClick={() => { setHinted(true); setMessage(`Hint: ${events[0].title} comes first.`); setHelp(false); }}>Get a hint</button></>}
      {helpTopic === "score" && <><h3>Each pair counts</h3><p>We check which event comes first in every pair. The share of right pairs gives a score from 0 to 1000, rounded to the nearest whole number.</p><p>With four events, swapping two neighbors gives 833. All right gives 1000; all reversed gives 0. A hint marks your turn as helped, with no point change.</p><p>This is a demo score. It is not saved or used for a real rank. A memory self-report is separate from this score.</p></>}
      {helpTopic === "sources" && <><h3>Read the story</h3><p>The original events come from Genesis 1, Genesis 6–9, Genesis 12, and Exodus 12–14. Results show each source and a short note.</p><p>We follow the order of the Bible story, without guessing dates. Church review is needed before ranked use. Added dates and sources need review too.</p></>}
      {helpTopic === "editing" && <><h3>Editing and versions</h3><p>Original set: {FIXTURE}. Playing: {version}. Edits stay in this browser view and do not change the original set. Nothing is published.</p><p>In the editor, edit one event at a time. Use Set order to move events into their right order, then Play preview to try a fresh copy. Edits do not change a turn already in progress.</p></>}
      {helpTopic === "bank" && <><h3>Leave a place open</h3><p>Set an event aside, then add it again at the end. You need every event before checking.</p><label className={styles.field}>Event<select value={bankChoice} onChange={e => setBankChoice(e.target.value)}>{events.map(event => <option key={event.id} value={event.id}>{event.title}</option>)}</select></label><button disabled={locked || !order.includes(bankChoice)} onClick={() => { changeOrder(order.filter(id => id !== bankChoice), "Event set aside."); setHelp(false); }}>Set aside</button></>}
    </div> : view === "edit" ? <div className={styles.editor}>
      <nav className={styles.pager} aria-label="Choose event to edit"><button disabled={editIndex === 0} onClick={() => { setEditIndex(editIndex - 1); setErrors([]); }}>Previous</button><span>Event {editIndex + 1} of {draft.length}</span><button disabled={editIndex === draft.length - 1} onClick={() => { setEditIndex(editIndex + 1); setErrors([]); }}>Next</button></nav>
      <div className={styles.tabs} role="group" aria-label="Event details">{["Name", "Source", "Time"].map((name, index) => <button key={name} aria-pressed={fieldStep === index} onClick={() => setFieldStep(index)}>{name}</button>)}</div>
      <div className={styles.fields}>
        {fieldStep === 0 && <>{field("title", "Event name")}{field("id", "Unique event ID")}</>}
        {fieldStep === 1 && <>{field("source", "Bible passage")}{field("note", "Short note", true)}</>}
        {fieldStep === 2 && <>{field("era", "Time period")}{field("date", "Date, if known (optional)")}{field("dateSource", "Source for that date")}<label className={styles.check}><input type="checkbox" checked={currentDraft.ambiguous} onChange={e => update("ambiguous", e.target.checked)} />The order is uncertain</label></>}
      </div>
      <div className={styles.smallActions}><button disabled={draft.length >= 8} onClick={() => { setDraft([...draft, { id: `event-${revision}-${draft.length + 1}`, title: "", source: "", note: "", era: "", date: "", dateSource: "", ambiguous: false }]); setEditIndex(draft.length); setFieldStep(0); setErrors([]); }}>Add event</button><button disabled={draft.length <= 4} onClick={() => { setDraft(draft.filter((_, index) => index !== editIndex)); setEditIndex(Math.max(0, editIndex - 1)); setErrors([]); }}>Remove</button></div>
      <div className={styles.toolbar}><button onClick={() => { setView("order"); setMessage(""); }}>Set order</button><button className={styles.primary} onClick={applyDraft}>Play preview</button></div>
    </div> : view === "order" ? <div>
      <p className={styles.prompt}>First at the top. Use 4–8 events.</p>
      <ol className={styles.editOrder}>{draft.map((event, index) => <li key={index} draggable onDragStart={e => { setEditorDrag(index); e.dataTransfer.setData("text/plain", String(index)); }} onDragEnd={() => setEditorDrag(null)} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (editorDrag !== null) moveDraft(editorDrag, index); setEditorDrag(null); }}><span>{index + 1}. {event.title || "New event"}</span><div className={styles.arrows}><button disabled={index === 0} aria-label={`Move event ${index + 1} earlier`} onClick={() => moveDraft(index, index - 1)}>↑</button><button disabled={index === draft.length - 1} aria-label={`Move event ${index + 1} later`} onClick={() => moveDraft(index, index + 1)}>↓</button></div></li>)}</ol>
      <div className={styles.toolbar}><button onClick={() => { setView("edit"); setMessage(""); }}>Edit event</button><button className={styles.primary} onClick={applyDraft}>Play preview</button></div>
    </div> : !started ? <div className={styles.start}><span className={styles.flourish} aria-hidden="true">✦</span><h3>What happened first?</h3><p>Put the Bible events in order,<br />from first to last.</p><button className={styles.primary} onClick={() => { setStarted(true); setMessage(""); }}>Start</button></div> : result !== null ? <div className={styles.results}>
      <div className={styles.score}><strong>{result}<small> / 1000</small></strong><span>{hinted ? "With a hint" : "Demo score"}</span></div>
      <p className={styles.prompt}>The right order · {answerIndex + 1} of {events.length}</p>
      <article className={styles.answer}><span className={styles.eyebrow}>{answer.era}</span><h3>{answer.title}</h3><p>{answer.note}</p><p className={styles.source}>{answer.source}{answer.date && ` · ${answer.date} (${answer.dateSource})`}</p></article>
      <nav className={styles.pager} aria-label="Read the right order"><button disabled={answerIndex === 0} onClick={() => setAnswerIndex(answerIndex - 1)}>Previous</button><span>{answerIndex + 1} / {events.length}</span><button disabled={answerIndex === events.length - 1} onClick={() => setAnswerIndex(answerIndex + 1)}>Next</button></nav>
      <button className={styles.primary} onClick={() => restart()}>Try again</button>
    </div> : <div className={styles.play}>
      <p className={styles.prompt}>First to last</p>
      <ol className={styles.timeline}>{order.map((id, index) => {
        const event = events.find(item => item.id === id)!;
        return <li key={id} className={styles.slot} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (dragged && order.includes(dragged)) changeOrder(moved(order, order.indexOf(dragged), index), `Moved to place ${index + 1}.`); setDragged(null); }}>
          <span className={styles.marker}>{index + 1}</span><article className={styles.card} draggable onDragStart={e => { setDragged(id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id); }} onDragEnd={() => setDragged(null)}><h3>{event.title}</h3><div className={styles.arrows}><button disabled={index === 0} aria-label={`Move ${event.title} earlier`} onClick={() => changeOrder(moved(order, index, index - 1), `${event.title} moved earlier.`)}><span className={styles.desktopArrow}>←</span><span className={styles.mobileArrow}>↑</span></button><button disabled={index === order.length - 1} aria-label={`Move ${event.title} later`} onClick={() => changeOrder(moved(order, index, index + 1), `${event.title} moved later.`)}><span className={styles.desktopArrow}>→</span><span className={styles.mobileArrow}>↓</span></button></div></article>
        </li>;
      })}</ol>
      {remaining.length > 0 && <div className={styles.bank}><label className={styles.field}>Add an event<select id="timeline-bank" value={remaining.some(event => event.id === bankChoice) ? bankChoice : remaining[0].id} onChange={e => setBankChoice(e.target.value)}>{remaining.map(event => <option key={event.id} value={event.id}>{event.title}</option>)}</select></label><button onClick={() => { const id = remaining.some(event => event.id === bankChoice) ? bankChoice : remaining[0].id; changeOrder([...order, id], "Event added at the end."); }}>Add</button></div>}
      <div className={styles.toolbar}><button disabled={!history.length} onClick={() => { setOrder(history[history.length - 1]); setHistory(history.slice(0, -1)); setMessage("Last move undone."); }}>Undo</button><button className={styles.primary} onClick={submit}>Check order</button></div>
    </div>}
    {!help && errors.length > 0 && <div role="alert" className={styles.errors}><p>{errors[0]}</p>{errors.length > 1 && <small>{errors.length - 1} more to fix. Start with this one.</small>}</div>}
    <div className={styles.feedback} role="status" aria-live="polite">{message}</div>
  </section>;
}
