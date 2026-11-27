"use client";

import { useState, type CSSProperties } from "react";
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
  if (new Set(events.map(event => event.id.trim())).size !== events.length) errors.push("Event IDs must be unique; duplicates conflict with the canonical order.");
  events.forEach((event, index) => {
    if (!event.id.trim() || !event.title.trim() || !event.source.trim() || !event.note.trim() || !event.era.trim()) errors.push(`Event ${index + 1}: ID, title, era, source, and explanation are required.`);
    if (event.ambiguous) errors.push(`Event ${index + 1}: resolve ambiguous chronology before using a strict order.`);
    if (event.date.trim() && !event.dateSource.trim()) errors.push(`Event ${index + 1}: a date label needs a supporting source.`);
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
  const [message, setMessage] = useState("Arrange the story from earliest to latest.");
  const [hinted, setHinted] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [dragged, setDragged] = useState<string | null>(null);
  const [editorDrag, setEditorDrag] = useState<number | null>(null);
  const locked = !started || result !== null;
  const remaining = events.filter(event => !order.includes(event.id));

  function changeOrder(next: string[], announcement: string) {
    if (locked) return;
    setHistory(previous => [...previous, order]);
    setOrder(next);
    setMessage(announcement);
  }
  function restart(nextEvents = events) {
    const nextTurn = turn + 1;
    setTurn(nextTurn); setOrder(shuffle(nextEvents, nextTurn)); setResult(null); setHistory([]); setHinted(false); setStarted(true);
    setMessage("Fresh sequence ready. Move events from earliest to latest.");
  }
  function submit() {
    const score = scoreTimeline(order, events);
    if (score === null) { setMessage("Place every event exactly once before submitting."); return; }
    setResult(score);
    setMessage(score === 1000 ? "Every event is in order. Your final demo score is 1000." : `Sequence submitted. Your final demo score is ${score}. Explore the source notes below.`);
  }
  function update(index: number, field: keyof TimelineEvent, value: string | boolean) {
    setDraft(previous => previous.map((event, i) => i === index ? { ...event, [field]: value } : event));
  }
  function applyDraft() {
    const issues = validate(draft); setErrors(issues);
    if (issues.length) return;
    const snapshot = draft.map(event => ({ ...event, id: event.id.trim() }));
    setEvents(snapshot); setRevision(revision + 1); setVersion(`local-preview-${revision + 1}`); restart(snapshot);
  }

  return <section className={styles.root} aria-label="Timeline game demonstration">
    <header className={styles.header}>
      <div><span className={styles.eyebrow}>DEMO · THE BIBLICAL STORY</span><h2>A story unfolding</h2><p>Trace the thread from beginnings to deliverance.</p></div>
      <span className={styles.seal} aria-hidden="true">I<br /><small>TIMELINE</small></span>
    </header>
    <div className={styles.intro}><div><strong>Earlier  Later</strong><p>Put all {events.length} events in narrative order. Use Earlier / Later, or drag cards onto another slot. You can undo moves until your one final submission.</p></div><span className={styles.version}>{version}</span></div>
    {!started && <div className={styles.start}><span aria-hidden="true">✦</span><h3>Where does the story begin?</h3><p>Read each event, then arrange the sequence. This is relative biblical narrative order; no historical dates are inferred.</p><button onClick={() => { setStarted(true); setMessage("Started. All events are ready to reorder."); }}>Begin timeline </button></div>}
    <div className={styles.axis} aria-hidden="true"><span>BEGINNINGS</span><span>THE STORY CONTINUES </span></div>
    <ol className={styles.timeline} style={{ "--event-count": events.length } as CSSProperties} aria-label="Your event sequence">
      {order.map((id, index) => {
        const event = events.find(item => item.id === id)!;
        return <li key={id} className={styles.slot} onDragOver={e => { if (!locked) e.preventDefault(); }} onDrop={e => { e.preventDefault(); if (dragged && order.includes(dragged)) changeOrder(moved(order, order.indexOf(dragged), index), `Moved ${events.find(item => item.id === dragged)?.title} to position ${index + 1}.`); setDragged(null); }}>
          <span className={styles.marker}>{String(index + 1).padStart(2, "0")}</span>
          <article className={styles.card} draggable={!locked} onDragStart={e => { setDragged(id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", id); }} onDragEnd={() => setDragged(null)}>
            <span className={styles.cardTop}><span>EVENT</span><span aria-hidden="true">⠿</span></span><h3>{event.title}</h3>{event.date && <p>{event.date}</p>}
            <div className={styles.moveControls}><button disabled={locked || index === 0} aria-label={`Move ${event.title} earlier`} onClick={() => changeOrder(moved(order, index, index - 1), `${event.title} moved to position ${index}.`)}> Earlier</button><button disabled={locked || index === order.length - 1} aria-label={`Move ${event.title} later`} onClick={() => changeOrder(moved(order, index, index + 1), `${event.title} moved to position ${index + 2}.`)}>Later </button></div>
            <button className={styles.textButton} disabled={locked} onClick={() => changeOrder(order.filter(item => item !== id), `${event.title} returned to the event bank.`)}>Return to bank</button>
          </article>
        </li>;
      })}
    </ol>
    {remaining.length > 0 && <div className={styles.bank}><strong>Event bank · {remaining.length} unplaced</strong><p>Place these events before submitting. They will be added at the end of your timeline.</p>{remaining.map(event => <button key={event.id} disabled={locked} onClick={() => changeOrder([...order, event.id], `${event.title} placed at position ${order.length + 1}.`)}>Place {event.title} +</button>)}</div>}
    <div className={styles.feedback} role="status" aria-live="polite">{message}</div>
    {started && result === null && <div className={styles.toolbar}><div><button disabled={!history.length} onClick={() => { setOrder(history[history.length - 1]); setHistory(history.slice(0, -1)); setMessage("Last move undone."); }}> Undo</button><button onClick={() => { setHinted(true); setMessage(`Hint: ${events[0].title} comes first. This round is marked as assisted.`); }}>Reveal a hint</button></div><button className={styles.primary} onClick={submit}>Submit sequence </button></div>}
    {result !== null && <section className={styles.results} aria-label="Final timeline result"><div className={styles.score}><div><span className={styles.eyebrow}>FINAL DEMO SCORE {hinted && "· ASSISTED"}</span><h3>{result}<small> / 1000</small></h3><p>{result === 1000 ? "The whole story, in order." : "Every connection is a chance to learn."}</p></div><button onClick={() => restart()}>Play again </button></div><h3>The narrative sequence</h3><ol className={styles.answer}>{events.map(event => <li key={event.id}><span className={styles.era}>{event.era}</span><h4>{event.title}</h4><p>{event.note}</p><p className={styles.source}>Source: {event.source}{event.date && ` · ${event.date} (${event.dateSource})`}</p></li>)}</ol></section>}
    <footer className={styles.footnote}><strong>Practice, with perspective.</strong> Score is the share of correctly ordered event pairs, rounded to 0–1000. Demo rank only; nothing is saved or published. Hints are labeled as assisted. Memory self-report is separate and does not affect this score. Sources are biblical passages; this fixture follows narrative sequence and awaits theology review for ranked use.</footer>
    {editor && <section className={styles.editor} aria-label="Manual timeline editor"><span className={styles.eyebrow}>LOCAL CONTENT STUDIO</span><h3>Shape the sequence</h3><p>Edit 4–8 events in canonical order. Move or drag rows to define that order. Applying creates a separate, frozen browser preview; further edits do not change its current round.</p><div className={styles.editorList}>{draft.map((event, index) => <fieldset key={index} draggable onDragStart={e => { if ((e.target as HTMLElement).closest("input, textarea")) { e.preventDefault(); return; } setEditorDrag(index); e.dataTransfer.setData("text/plain", String(index)); }} onDragEnd={() => setEditorDrag(null)} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (editorDrag !== null) setDraft(moved(draft, editorDrag, index)); setEditorDrag(null); }}><legend>Canonical event {index + 1}</legend><div className={styles.fields}>{([ ["id", "Unique ID"], ["title", "Event title"], ["era", "Era marker"], ["source", "Biblical source"], ["date", "Optional supported date label"], ["dateSource", "Date supporting source"] ] as const).map(([field, label]) => <label key={field}>{label}<input value={event[field]} onChange={e => update(index, field, e.target.value)} /></label>)}<label className={styles.wide}>Explanation<textarea value={event.note} onChange={e => update(index, "note", e.target.value)} /></label></div><label className={styles.check}><input type="checkbox" checked={event.ambiguous} onChange={e => update(index, "ambiguous", e.target.checked)} />Chronology is ambiguous (blocks strict-order preview)</label><div className={styles.editorActions}><button disabled={index === 0} onClick={() => setDraft(moved(draft, index, index - 1))} aria-label={`Move canonical event ${index + 1} up`}> Up</button><button disabled={index === draft.length - 1} onClick={() => setDraft(moved(draft, index, index + 1))} aria-label={`Move canonical event ${index + 1} down`}> Down</button><button disabled={draft.length <= 4} onClick={() => setDraft(draft.filter((_, i) => i !== index))}>Remove event</button></div></fieldset>)}</div><div className={styles.toolbar}><button disabled={draft.length >= 8} onClick={() => setDraft([...draft, { id: `event-${draft.length + 1}`, title: "", era: "", source: "", note: "", date: "", dateSource: "", ambiguous: false }])}>+ Add event</button><button className={styles.primary} onClick={applyDraft}>Apply & play fresh preview </button></div>{errors.length > 0 && <div role="alert" className={styles.errors}><strong>Resolve before previewing</strong><ul>{errors.map(error => <li key={error}>{error}</li>)}</ul></div>}<p className={styles.source}>Original fixture: {FIXTURE}. Current playable snapshot: {version}. No production content or rank writes.</p></section>}
  </section>;
}
