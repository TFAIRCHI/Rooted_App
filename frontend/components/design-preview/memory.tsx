"use client";

import { useEffect, useState } from "react";
import { normalizedScore, type SimulationProps } from "./game-contract";
import styles from "./memory.module.css";

type Passage = { reference: string; prompt: string; text: string; translation: string; source: string; variants: string; practice: boolean; assessment: boolean };
type Review = { due: string; reviewed: string; rating: string };
type Reviews = Record<string, Review>;
const STORAGE = "rooted-memory-demo-r1";
const intervals = [{ label: "Again", detail: "10 minutes", ms: 600000 }, { label: "Hard", detail: "1 day", ms: 86400000 }, { label: "Good", detail: "3 days", ms: 259200000 }, { label: "Easy", detail: "7 days", ms: 604800000 }];
const fixture: Passage[] = [
  { reference: "Psalm 119:11", prompt: "Recall the whole verse.", text: "Thy word have I hid in mine heart, that I might not sin against thee.", translation: "KJV", source: "Psalm 119:11 · King James Version (public domain in the United States)", variants: "", practice: true, assessment: true },
  { reference: "Psalm 23:1", prompt: "Recall the whole verse.", text: "The LORD is my shepherd; I shall not want.", translation: "KJV", source: "Psalm 23:1 · King James Version (public domain in the United States)", variants: "", practice: true, assessment: true },
  { reference: "John 11:35", prompt: "Recall the whole verse.", text: "Jesus wept.", translation: "KJV", source: "John 11:35 · King James Version (public domain in the United States)", variants: "", practice: true, assessment: true },
];
// Exact normalized token sequence: NFKC Unicode, case, punctuation, and spacing only.
export function normalizeMemoryAnswer(value: string) {
  return value.normalize("NFKC").toLocaleLowerCase("en-US").replace(/[\p{P}\p{S}]/gu, " ").trim().replace(/\s+/gu, " ");
}
const reviewKey = (p: Passage) => `${p.reference}|${p.text}`;
const matches = (answer: string, passage: Passage) => [passage.text, ...passage.variants.split("\n").filter(v => v.trim())].some(v => normalizeMemoryAnswer(v) === normalizeMemoryAnswer(answer));

export function MemorySimulation({ editor = false }: SimulationProps) {
  const [deck, setDeck] = useState<Passage[]>(fixture);
  const [draft, setDraft] = useState<Passage[]>(fixture.map(p => ({ ...p })));
  const [licensed, setLicensed] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [mode, setMode] = useState<"intro" | "practice" | "recall" | "results">("intro");
  const [reviews, setReviews] = useState<Reviews>({});
  const [ready, setReady] = useState(false);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [answer, setAnswer] = useState("");
  const [answers, setAnswers] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [clock, setClock] = useState(0);
  const practice = deck.filter(p => p.practice);
  const assessment = deck.filter(p => p.assessment);
  const card = mode === "recall" ? assessment[index] : practice[index % practice.length];
  const correct = answers.reduce((n, a, i) => n + Number(matches(a, assessment[i])), 0);

  useEffect(() => {
    if (!editor) {
      try {
        const saved: unknown = JSON.parse(sessionStorage.getItem(STORAGE) || "{}");
        if (saved && typeof saved === "object" && !Array.isArray(saved)) {
          const valid: Reviews = {};
          for (const [key, value] of Object.entries(saved)) {
            if (value && typeof value === "object" && "due" in value && "reviewed" in value && "rating" in value && typeof value.due === "string" && typeof value.reviewed === "string" && typeof value.rating === "string" && Number.isFinite(Date.parse(value.due)) && Number.isFinite(Date.parse(value.reviewed))) valid[key] = value as Review;
          }
          setReviews(valid);
        }
      } catch { setNotice("Session storage is unavailable. Practice still works for this visit."); }
    }
    setClock(Date.now());
    setReady(true);
    const tick = window.setInterval(() => setClock(Date.now()), 30000);
    return () => window.clearInterval(tick);
  }, [editor]);

  function start(next: "practice" | "recall") {
    setMode(next); setIndex(0); setFlipped(false); setAnswers([]); setAnswer(""); setNotice("");
  }
  function rate(interval: typeof intervals[number]) {
    const now = Date.now();
    const due = new Date(now + interval.ms).toISOString();
    const updated = { ...reviews, [reviewKey(card)]: { due, reviewed: new Date(now).toISOString(), rating: interval.label } };
    setReviews(updated); setClock(now);
    let storageNote = "";
    if (!editor) {
      try { sessionStorage.setItem(STORAGE, JSON.stringify(updated)); }
      catch { storageNote = " Storage unavailable; kept only until this page closes."; }
    }
    setNotice(`${card.reference}: ${interval.label}. Next review ${new Date(due).toLocaleString()}.${storageNote}`);
    setIndex((index + 1) % practice.length); setFlipped(false);
  }
  function commitAnswer() {
    if (!normalizeMemoryAnswer(answer)) { setNotice("Enter the whole passage before committing your answer."); return; }
    const next = [...answers, answer];
    setAnswers(next); setAnswer(""); setNotice("");
    if (next.length === assessment.length) setMode("results"); else setIndex(index + 1);
  }
  function updateDraft(i: number, patch: Partial<Passage>) { setDraft(draft.map((p, n) => n === i ? { ...p, ...patch } : p)); }
  function applyDraft() {
    const problems: string[] = [];
    const selected = draft.filter(p => p.assessment).length;
    if (selected < 3 || selected > 5) problems.push("Select 3–5 distinct passages for the recall assessment.");
    if (!draft.some(p => p.practice)) problems.push("Select at least one practice passage.");
    if (!licensed) problems.push("Confirm that you have checked passage sources and permission for demo use.");
    const seen = new Set<string>();
    draft.forEach((p, i) => {
      if (![p.reference, p.prompt, p.text, p.translation, p.source].every(v => v.trim())) problems.push(`Passage ${i + 1}: complete reference, prompt, source text, translation and provenance.`);
      if (!normalizeMemoryAnswer(p.text)) problems.push(`Passage ${i + 1}: source text must contain words.`);
      if (p.variants.split("\n").some(v => v.trim() && !normalizeMemoryAnswer(v))) problems.push(`Passage ${i + 1}: each accepted variant must contain words.`);
      if (p.assessment) {
        const key = normalizeMemoryAnswer(p.reference);
        const textKey = `text:${normalizeMemoryAnswer(p.text)}`;
        if (seen.has(key) || seen.has(textKey)) problems.push("Assessment passages must have distinct references and texts.");
        seen.add(key); seen.add(textKey);
      }
    });
    setErrors(problems);
    if (!problems.length) { setDeck(draft.map(p => ({ ...p }))); setMode("intro"); setReviews({}); setIndex(0); setAnswers([]); setFlipped(false); setNotice("Edited deck applied. Start practice or recall below to play your preview."); }
  }

  return <section className={styles.memory} aria-label="Memory cards demo">
    <header className={styles.header}><div><span className={styles.eyebrow}>DEMO · MEMORY / FIXTURE r1</span><h2>Hide it in your heart.</h2><p>A quiet place to return to the words that stay with you.</p></div><span className={styles.seal} aria-hidden="true">M<br /><small>01</small></span></header>
    {editor && <details className={styles.editor} open><summary>Manual deck editor & playable preview</summary><p>Use complete, sourced passages. Edits stay in this preview. Review policy v1 is fixed: Again 10 minutes · Hard 1 day · Good 3 days · Easy 7 days.</p>
      {draft.map((p, i) => <fieldset key={i}><legend>Passage {i + 1}</legend><div className={styles.fields}>
        <label>Reference<input value={p.reference} onChange={e => updateDraft(i, { reference: e.target.value })} /></label><label>Translation<input value={p.translation} onChange={e => updateDraft(i, { translation: e.target.value })} /></label>
        <label>Recall prompt<input value={p.prompt} onChange={e => updateDraft(i, { prompt: e.target.value })} /></label><label>Source / licensing provenance<input value={p.source} onChange={e => updateDraft(i, { source: e.target.value })} /></label></div>
        <label>Canonical whole passage<textarea value={p.text} onChange={e => updateDraft(i, { text: e.target.value })} /></label><label>Explicit accepted variants (one complete answer per line)<textarea value={p.variants} onChange={e => updateDraft(i, { variants: e.target.value })} /></label>
        <p className={styles.normalized}>Normalized answer: {normalizeMemoryAnswer(p.text) || "No words yet"}</p>
        <div className={styles.actions}><label className={styles.check}><input type="checkbox" checked={p.practice} onChange={e => updateDraft(i, { practice: e.target.checked })} />Practice deck</label><label className={styles.check}><input type="checkbox" checked={p.assessment} onChange={e => updateDraft(i, { assessment: e.target.checked })} />Assessment subset</label><button type="button" onClick={() => setDraft(draft.filter((_, n) => n !== i))}>Remove passage {i + 1}</button></div>
      </fieldset>)}
      <button type="button" disabled={draft.length >= 8} onClick={() => setDraft([...draft, { reference: "", prompt: "Recall the whole verse.", text: "", translation: "", source: "", variants: "", practice: true, assessment: false }])}>Add passage (up to 8)</button>
      <label className={styles.check}><input type="checkbox" checked={licensed} onChange={e => setLicensed(e.target.checked)} />I checked sources and permission for every passage and variant.</label>
      <p>Normalization uses Unicode NFKC, lower case, punctuation/symbols as spaces, and collapsed whitespace. All words and their order must match. Permission confirmation is an editorial attestation, not automated license verification.</p>
      <button className={styles.primary} type="button" onClick={applyDraft}>Apply deck & restart playable preview</button>
      {errors.length > 0 && <ul role="alert">{errors.map((error, i) => <li key={i}>{error}</li>)}</ul>}
    </details>}
    <div className={styles.status}><span>{editor ? "EDITOR PREVIEW · NO SCORE SAVED" : "OFFLINE GUEST · BROWSER SESSION ONLY"}</span><span>Practice ≠ rank</span></div>
    {mode === "intro" && <div className={styles.welcome}><span className={styles.eyebrow}>TWO WAYS TO REMEMBER</span><h3>Turn a card. Take your time.</h3><p>In practice, recall privately, flip the card, then choose how it felt. Each rating sets a fixed next review date. Your self-report never earns rank points.</p><div className={styles.choices}><div><strong>01 / Practice deck</strong><p>{practice.length} cards · flip, reflect, schedule</p><button className={styles.primary} onClick={() => start("practice")}>Start practice</button></div><div><strong>02 / Whole-passage recall</strong><p>{assessment.length} passages · one committed answer each</p><button onClick={() => start("recall")}>Start recall assessment</button></div></div><p className={styles.fine}>Recall is a separate demo assessment. Type each complete passage from its reference; answers are revealed only after all submissions. Paste and assistive input are welcome. Closed-book conditions cannot be enforced. No rank is written.</p></div>}
    {mode === "practice" && <div className={styles.play}><div className={styles.row}><span className={styles.eyebrow}>PRIVATE PRACTICE · {index + 1} / {practice.length}</span><button onClick={() => { setMode("intro"); setNotice(""); }}>Back to choices</button></div><p>Try recalling the passage before turning the card. Use Enter or Space on the card to flip.</p><button className={`${styles.card} ${flipped ? styles.revealed : ""}`} onClick={() => setFlipped(!flipped)} aria-label={`${flipped ? "Hide passage" : "Reveal passage"}: ${card.reference}`} aria-pressed={flipped}><span className={styles.eyebrow}>{flipped ? "THE PASSAGE" : "BRING IT TO MIND"}</span><strong>{flipped ? card.text : card.reference}</strong><span>{card.translation} · {flipped ? "Turn to reference " : "Turn to reveal "}</span></button><p className={styles.due}>{reviews[reviewKey(card)] ? `Next review: ${new Date(reviews[reviewKey(card)].due).toLocaleString()}` : "New card · ready for its first review"}</p><p>How did recall feel? Flip the card to unlock your private rating.</p><div className={styles.ratings}>{intervals.map(interval => <button key={interval.label} disabled={!flipped} onClick={() => rate(interval)}><strong>{interval.label}</strong><span>{interval.detail}</span></button>)}</div></div>}
    {mode === "recall" && <div className={styles.play}><div className={styles.row}><span className={styles.eyebrow}>OBJECTIVE RECALL · {index + 1} / {assessment.length}</span><button onClick={() => { setMode("intro"); setNotice("Recall attempt discarded. No result saved."); }}>Leave assessment</button></div><h3>{card.reference} <small>{card.translation}</small></h3><p>{card.prompt}</p><form onSubmit={e => { e.preventDefault(); commitAnswer(); }}><label htmlFor="memory-whole-answer">Your complete passage</label><textarea id="memory-whole-answer" value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Recall the whole passage…" rows={6} autoComplete="off" /><p className={styles.fine}>Case, Unicode, punctuation and spacing are normalized. Missing or changed words fail. One submission per passage; no hints in assessment.</p><button className={styles.primary} type="submit">Commit answer {index + 1} of {assessment.length}</button></form></div>}
    {mode === "results" && <div className={styles.results}><span className={styles.eyebrow}>RECALL COMPLETE · {editor ? "PREVIEW ONLY" : "DEMO RESULT"}</span><h3>{correct} of {assessment.length} passages recalled</h3><p className={styles.score}>{normalizedScore(correct, assessment.length)}<span> / 1000</span></p><p>Exact normalized passage matches. 2 of 3 = 667. Practice ratings do not affect this result. No leaderboard or rank write.</p>{assessment.map((p, i) => <article className={styles.result} key={i}><strong>{matches(answers[i], p) ? "✓ Recalled" : "✕ Needs another visit"} · {p.reference}</strong><p>Your answer: {answers[i]}</p><p>Canonical: {p.text}</p>{p.variants.trim() && <p>Accepted variants: {p.variants.split("\n").join(" / ")}</p>}<small>{p.source}</small></article>)}<div className={styles.actions}><button className={styles.primary} onClick={() => start("recall")}>Replay recall</button><button onClick={() => start("practice")}>Return to practice</button></div></div>}
    <p className={styles.notice} role="status" aria-live="polite">{notice}</p>
    {mode !== "recall" && <details className={styles.review}><summary>Practice review dates · {ready ? practice.filter(p => !reviews[reviewKey(p)] || Date.parse(reviews[reviewKey(p)].due) <= clock).length : "—"} due</summary><ul>{practice.map((p, i) => <li key={i}><strong>{p.reference}</strong><span>{reviews[reviewKey(p)] ? `${reviews[reviewKey(p)].rating} · ${new Date(reviews[reviewKey(p)].due).toLocaleString()}${Date.parse(reviews[reviewKey(p)].due) <= clock ? " · Due now" : ""}` : "New · due now"}</span><button onClick={() => { setMode("practice"); setIndex(i); setFlipped(false); setNotice(""); }}>Review {p.reference}</button></li>)}</ul></details>}
    <footer className={styles.footer}><details><summary>Sources & demo boundaries</summary><p>Immutable starter fixture r1: {fixture.length} KJV passages. Public domain in the United States; rights may vary by location.</p><ul>{deck.map((p, i) => <li key={i}>{p.source}</li>)}</ul><p>Proposed visual direction, not approved church branding. No live services, publication, member identity or rank writes. Practice is private to this tab’s browser session and resumes on reload. Due dates are stored as UTC and displayed locally. This offline demo uses device review time; production server timestamps, syncing and My Growth integration are outside this prototype.</p><p>Fixed interval policy v1 is not an adaptive scheduling algorithm. Editor previews do not persist review state or scores.</p></details></footer>
  </section>;
}
