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
const helpTopics = [
  { title: "Practice", text: "Remember the words, turn the card, then choose how it felt. Your choice sets a next review date and never earns points." },
  { title: "Try recall", text: "Write each whole passage once. Answers appear when you finish. Every word must match, in order. Capital letters, punctuation and spacing do not matter." },
  { title: "Make it your own", text: "Pasting and assistive input are welcome. We cannot check whether you used a Bible." },
  { title: "Next review", text: "Again: 10 minutes. Hard: 1 day. Good: 3 days. Easy: 7 days. These are fixed times, not an adaptive learning system." },
  { title: "Your privacy", text: "Practice dates stay private in this tab for this browser session and return on reload. Nothing syncs. No leaderboard points or scores are saved. Editor practice is unsaved." },
  { title: "Dates and time", text: "This offline demo uses your device clock. Dates are stored in UTC and shown in your local time." },
  { title: "Recall points", text: "Correct passages ÷ all passages × 1000, rounded. Two of three gives 667. Practice choices never change this result." },
  { title: "Checking the words", text: "Unicode NFKC, case, punctuation/symbols as spaces and repeated whitespace are normalized. Missing or changed words fail. Only listed whole-answer alternatives count." },
  { title: "Editing passages", text: "Use complete passages, record their translation and source, and check permission. The checkbox records your review; it cannot verify a license. Choose 3–5 distinct passages for recall and at least one for practice." },
  { title: "About this demo", text: "The starter deck is fixture r1. The proposed visual direction is not approved church branding. Passage sources are available below." },
];
const editSteps = ["Reference and translation", "Recall question", "Complete passage", "Other accepted wording", "Record the source", "Choose where it appears", "Check permission", "Add or remove passages"];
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
  const [mode, setMode] = useState<"intro" | "practice" | "recall" | "results" | "feedback" | "dates" | "help" | "sources">("intro");
  const [editing, setEditing] = useState(editor);
  const [editIndex, setEditIndex] = useState(0);
  const [editStep, setEditStep] = useState(0);
  const [detailIndex, setDetailIndex] = useState(0);
  const [helpIndex, setHelpIndex] = useState(0);
  const [returnMode, setReturnMode] = useState<typeof mode>("intro");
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
    setNotice(`Saved: ${interval.label}. Next ${new Date(due).toLocaleString()}.${storageNote}`);
    setIndex((index + 1) % practice.length); setFlipped(false);
  }
  function commitAnswer() {
    if (!normalizeMemoryAnswer(answer)) { setNotice("Write the whole passage first."); return; }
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
    if (!problems.length) { setDeck(draft.map(p => ({ ...p }))); setMode("intro"); setReviews({}); setIndex(0); setAnswers([]); setFlipped(false); setNotice("Your deck is ready to try."); setEditing(false); }
  }

  const editingPassage = draft[editIndex];
  const detailPassage = mode === "feedback" ? assessment[detailIndex] : mode === "dates" ? practice[detailIndex] : deck[detailIndex];
  function goHome() { setMode("intro"); setNotice(""); }
  function pageButtons(count: number) {
    return <nav className={styles.pager} aria-label="Passages"><button disabled={detailIndex === 0} onClick={() => setDetailIndex(detailIndex - 1)}>Previous</button><span>{detailIndex + 1} / {count}</span><button disabled={detailIndex >= count - 1} onClick={() => setDetailIndex(detailIndex + 1)}>Next</button></nav>;
  }
  return <section className={`${styles.memory} ${editing ? styles.editing : ""}`} aria-label="Memory cards demo">
    <header className={styles.header}><div>{!editing && <span className={styles.eyebrow}>MEMORY · DEMO</span>}<h2>{editing ? "Memory" : "Hide it in your heart."}</h2></div><div className={styles.headerActions}>{editing && mode !== "help" && mode !== "sources" && <button onClick={() => { setEditing(false); setMode("intro"); setNotice(""); }}>Try deck</button>}<button onClick={() => { if (mode === "help") setMode(returnMode); else { setReturnMode(mode); setHelpIndex(0); setMode("help"); } setNotice(""); }}>{mode === "help" ? "Close Help" : "Help"}</button></div></header>
    {editor && !editing && <nav className={styles.editorNav} aria-label="Editor or preview"><button onClick={() => { setEditing(true); setMode("intro"); setNotice(""); }}>Edit passages</button></nav>}
    {mode === "help" ? <div className={styles.content}><span className={styles.eyebrow}>HELP · {helpIndex + 1} / {helpTopics.length}</span><h3>{helpTopics[helpIndex].title}</h3><p>{helpTopics[helpIndex].text}</p><nav className={styles.pager} aria-label="Help topics"><button disabled={helpIndex === 0} onClick={() => setHelpIndex(helpIndex - 1)}>Back</button><button disabled={helpIndex === helpTopics.length - 1} onClick={() => setHelpIndex(helpIndex + 1)}>Next</button></nav><button className={styles.textButton} onClick={() => { setDetailIndex(0); setMode("sources"); }}>Read passage sources</button></div>
    : editing && mode !== "sources" ? <div className={styles.content}>
      <label>Passage<select value={editIndex} onChange={e => { setEditIndex(Number(e.target.value)); setErrors([]); }}>{draft.map((passage, i) => <option key={i} value={i}>{i + 1}. {passage.reference || "New passage"}</option>)}</select></label>
      <nav className={styles.pager} aria-label="Editing steps"><button disabled={editStep === 0} onClick={() => { setEditStep(editStep - 1); setErrors([]); }}>Back</button><span>Step {editStep + 1} / {editSteps.length}</span><button disabled={editStep === editSteps.length - 1} onClick={() => { setEditStep(editStep + 1); setErrors([]); }}>Next step</button></nav>
      <h3>{editSteps[editStep]}</h3>
      {editStep === 0 && <><label>Reference<input value={editingPassage.reference} onChange={e => updateDraft(editIndex, { reference: e.target.value })} /></label><label>Translation<input value={editingPassage.translation} onChange={e => updateDraft(editIndex, { translation: e.target.value })} /></label></>}
      {editStep === 1 && <label>Question shown during recall<input value={editingPassage.prompt} onChange={e => updateDraft(editIndex, { prompt: e.target.value })} /></label>}
      {editStep === 2 && <label>Complete passage<textarea rows={4} value={editingPassage.text} onChange={e => updateDraft(editIndex, { text: e.target.value })} /></label>}
      {editStep === 3 && <><label>Other whole answers you accept<textarea rows={3} value={editingPassage.variants} onChange={e => updateDraft(editIndex, { variants: e.target.value })} /></label><p className={styles.fine}>One complete answer per line. Leave empty if none.</p><details><summary>See how the answer is checked</summary><p className={styles.normalized}>{normalizeMemoryAnswer(editingPassage.text) || "No words yet"}</p></details></>}
      {editStep === 4 && <label>Source and permission notes<textarea rows={4} value={editingPassage.source} onChange={e => updateDraft(editIndex, { source: e.target.value })} /></label>}
      {editStep === 5 && <><label className={styles.check}><input type="checkbox" checked={editingPassage.practice} onChange={e => updateDraft(editIndex, { practice: e.target.checked })} />Use for practice</label><label className={styles.check}><input type="checkbox" checked={editingPassage.assessment} onChange={e => updateDraft(editIndex, { assessment: e.target.checked })} />Use for recall</label></>}
      {editStep === 6 && <><label className={styles.check}><input type="checkbox" checked={licensed} onChange={e => setLicensed(e.target.checked)} />I checked sources and permission for the whole deck.</label><button className={styles.primary} onClick={applyDraft}>Save deck & try it</button></>}
      {editStep === 7 && <div className={styles.actions}><button disabled={draft.length >= 8} onClick={() => { setDraft([...draft, { reference: "", prompt: "Recall the whole verse.", text: "", translation: "", source: "", variants: "", practice: true, assessment: false }]); setEditIndex(draft.length); setEditStep(0); }}>Add passage</button><button disabled={draft.length <= 1} onClick={() => { setDraft(draft.filter((_, i) => i !== editIndex)); setEditIndex(Math.max(0, editIndex - 1)); }}>Remove this passage</button></div>}
      {errors.length > 0 && <ul role="alert">{errors.map((error, i) => <li key={i}>{error}</li>)}</ul>}
    </div>
    : <>
      {mode === "intro" && <div className={styles.content}><h3>A little practice, every day.</h3><div className={styles.choices}><button className={styles.choice} onClick={() => start("practice")}><strong>Practice</strong><span>Turn a card. Choose how it felt.</span></button><button className={styles.choice} onClick={() => start("recall")}><strong>Try recall</strong><span>Write {assessment.length} whole passages.</span></button></div><button className={styles.textButton} onClick={() => { setDetailIndex(0); setMode("dates"); setNotice(""); }}>Review dates · {ready ? practice.filter(p => !reviews[reviewKey(p)] || Date.parse(reviews[reviewKey(p)].due) <= clock).length : "—"} ready</button><p className={styles.fine}>{editor ? "Preview · nothing saved" : "Private practice · no leaderboard points"}</p></div>}
      {mode === "practice" && <div className={styles.content}><div className={styles.row}><span>Practice · {index + 1} / {practice.length}</span><button onClick={goHome}>Done</button></div><button className={`${styles.card} ${flipped ? styles.revealed : ""}`} onClick={() => setFlipped(!flipped)} aria-label={`${flipped ? "Hide passage" : "Reveal passage"}: ${card.reference}`} aria-pressed={flipped}><span className={styles.eyebrow}>{flipped ? card.reference : "REMEMBER THE WORDS"}</span><strong>{flipped ? card.text : card.reference}</strong><span>{card.translation} · Tap to {flipped ? "turn back" : "reveal"}</span></button><p className={styles.ratingPrompt}>{flipped ? "How did recall feel?" : "Try remembering, then turn the card."}</p><div className={styles.ratings}>{intervals.map(interval => <button key={interval.label} disabled={!flipped} onClick={() => rate(interval)}><strong>{interval.label}</strong><span>{interval.detail}</span></button>)}</div></div>}
      {mode === "recall" && <div className={styles.content}><div className={styles.row}><span>Recall · {index + 1} / {assessment.length}</span><button onClick={goHome}>Leave</button></div><h3>{card.reference} <small>{card.translation}</small></h3><p>{card.prompt}</p><form onSubmit={e => { e.preventDefault(); commitAnswer(); }}><label htmlFor="memory-whole-answer">The whole passage<textarea id="memory-whole-answer" value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Write the words…" rows={4} autoComplete="off" /></label><button className={styles.primary} type="submit">{index + 1 === assessment.length ? "Finish recall" : "Submit & next"}</button></form><p className={styles.fine}>One try per passage. Answers appear at the end.</p></div>}
      {mode === "results" && <div className={styles.content}><span className={styles.eyebrow}>RECALL COMPLETE</span><h3>{correct} of {assessment.length} recalled</h3><p className={styles.score}>{normalizedScore(correct, assessment.length)}<span> / 1000</span></p><p className={styles.fine}>Demo points · no leaderboard entry</p><div className={styles.choices}><button className={styles.primary} onClick={() => { setDetailIndex(0); setMode("feedback"); }}>Review answers</button><button onClick={() => start("recall")}>Try again</button><button onClick={goHome}>Back to choices</button></div></div>}
      {mode === "feedback" && <div className={styles.content}><div className={styles.row}><span>Your answers</span><button onClick={() => setMode("results")}>Back to result</button></div><h3>{detailPassage.reference}</h3><p><strong>{matches(answers[detailIndex], detailPassage) ? "Recalled" : "Keep practicing"}</strong></p><article className={styles.result}><p><strong>Your words</strong><br />{answers[detailIndex]}</p><p><strong>Passage · {detailPassage.translation}</strong><br />{detailPassage.text}</p>{detailPassage.variants.trim() && <details><summary>Other accepted answers</summary><p>{detailPassage.variants}</p></details>}</article>{pageButtons(assessment.length)}</div>}
      {mode === "dates" && <div className={styles.content}><div className={styles.row}><span>Practice dates</span><button onClick={goHome}>Back</button></div><h3>{detailPassage.reference}</h3><p>{reviews[reviewKey(detailPassage)] ? `Next review: ${new Date(reviews[reviewKey(detailPassage)].due).toLocaleString()}` : "New card · ready now"}</p>{reviews[reviewKey(detailPassage)] && <p className={styles.fine}>Last choice: {reviews[reviewKey(detailPassage)].rating}</p>}<button className={styles.primary} onClick={() => { setIndex(detailIndex); setMode("practice"); setFlipped(false); setNotice(""); }}>Practice this passage</button>{pageButtons(practice.length)}</div>}
      {mode === "sources" && <div className={styles.content}><div className={styles.row}><span>Passage sources</span><button onClick={() => setMode("help")}>Back to Help</button></div><h3>{detailPassage.reference}</h3><p>{detailPassage.source}</p><p className={styles.fine}>Starter KJV passages are public domain in the United States. Rights may vary elsewhere.</p>{pageButtons(deck.length)}</div>}
    </>}
    {notice && <p className={styles.notice} role="status" aria-live="polite">{notice}</p>}
  </section>;
}
