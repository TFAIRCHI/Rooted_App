"use client";

import { useId, useRef, useState } from "react";
import { normalizedScore, type SimulationProps } from "./game-contract";
import s from "./verse.module.css";

type Passage = { id: string; reference: string; text: string; translation: string; selected: number[]; distractors: string; hints: Record<number, string>; alternatives: Record<number, string> };
const FIXTURE: Passage[] = [
  { id: "ps119", reference: "Psalm 119:105", text: "Thy word is a lamp unto my feet, and a light unto my path.", translation: "KJV", selected: [4, 10], distractors: "shield, rock", hints: { 4: "Something that helps you see in the dark.", 10: "The opposite of darkness." }, alternatives: {} },
  { id: "ps23", reference: "Psalm 23:1", text: "The LORD is my shepherd; I shall not want.", translation: "KJV", selected: [4, 8], distractors: "king, fear", hints: { 4: "Someone who tends a flock.", 8: "To lack what you need." }, alternatives: {} },
];
const tokens = (p: Passage) => p.text.split(" ");
const word = (t: string) => t.replace(/[^a-zA-Z]/g, "");
const norm = (t: string) => t.trim().toLowerCase();
const clone = (p: Passage[]) => JSON.parse(JSON.stringify(p)) as Passage[];
function validate(passages: Passage[]) {
  const errors: string[] = [];
  const count = passages.reduce((n, p) => n + p.selected.length, 0);
  if (passages.length < 2 || passages.length > 4 || count < 4 || count > 12) errors.push("Use 2–4 passages and 4–12 blanks in total.");
  passages.forEach(p => {
    if (p.translation !== "KJV") errors.push(`${p.reference}: translation must match the supplied KJV text.`);
    if (new Set(p.selected).size !== p.selected.length || p.selected.some(i => !Number.isInteger(i) || i < 0 || i >= tokens(p).length)) errors.push(`${p.reference}: invalid or overlapping blank positions.`);
    if (!p.selected.length) errors.push(`${p.reference}: select at least one blank to create a bank.`);
    const answers = p.selected.map(i => norm(word(tokens(p)[i] || "")));
    const distractors = p.distractors.split(",").map(norm).filter(Boolean);
    if (new Set(distractors).size !== distractors.length || distractors.some(d => answers.includes(d))) errors.push(`${p.reference}: remove duplicate options or distractors that are answers.`);
    const seen = new Map<string, number>();
    p.selected.forEach(i => {
      const values = [word(tokens(p)[i] || ""), ...(p.alternatives[i] || "").split(",")].map(norm).filter(Boolean);
      if (new Set(values).size !== values.length) errors.push(`${p.reference}: duplicate accepted spelling at word ${i + 1}.`);
      values.forEach(v => { if (seen.has(v) && seen.get(v) !== i && v !== norm(word(tokens(p)[i] || ""))) errors.push(`${p.reference}: ambiguous accepted spelling “${v}”.`); seen.set(v, i); });
    });
  });
  return [...new Set(errors)];
}

export function VerseSimulation({ editor = false }: SimulationProps) {
  const helpDialog = useRef<HTMLDialogElement>(null);
  const helpTitle = useId();
  const [helpTopic, setHelpTopic] = useState(0);
  const helpTopics = [
    ["How to play", "Select a blank, then choose a word or use Type instead. Undo is available until you check."],
    ["Scoring", "First correct, unhinted answer = 1 unit. Hint, reveal or first wrong answer = 0. Score = rounded 1000 × units ÷ blanks; 2 of 4 = 500. Practice and editor previews carry no rank credit."],
    ["Source", "Supplied public-domain KJV passages, browser fixture v1. Edits create a separate playable snapshot. No live scores, accounts or publication. Memory self-report is a separate activity."],
    ["Keeping your place", "Pause keeps your place while this demo stays open. Refresh starts over."],
    ...(editor ? [["Editor", "Choose blanks, adjust options, then preview. Use 2–4 passages and 4–12 blanks. This fixture supplies two KJV passages. ESV is unavailable. Repeated words have distinct slot IDs."]] : []),
  ];
  const [draft, setDraft] = useState(() => clone(FIXTURE));
  const [passages, setPassages] = useState(() => clone(FIXTURE));
  const [editing, setEditing] = useState(0);
  const [step, setStep] = useState(0);
  const [wordPage, setWordPage] = useState(0);
  const [category, setCategory] = useState('bank');
  const [editSlot, setEditSlot] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [difficulty, setDifficulty] = useState("Reflective");
  const [level, setLevel] = useState("Reflective");
  const [enabled, setEnabled] = useState(false);
  const [phase, setPhase] = useState<"intro" | "play" | "feedback" | "done" | "paused">("intro");
  const [practice, setPractice] = useState(false);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [focus, setFocus] = useState(4);
  const [hinted, setHinted] = useState<number[]>([]);
  const [earned, setEarned] = useState(0);
  const [message, setMessage] = useState("");
  const [correct, setCorrect] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const p = passages[index];
  const positions = [...p.selected].sort((a, b) => a - b);
  const total = passages.reduce((n, v) => n + v.selected.length, 0);
  function reset(next = passages) { setIndex(0); setAnswers({}); setHinted([]); setEarned(0); setCorrect([]); setSubmitted(false); setFocus(Math.min(...next[0].selected)); setMessage(""); setPhase("intro"); }
  function updateDraft(update: Partial<Passage>) { setDraft(draft.map((v, i) => i === editing ? { ...v, ...update } : v)); }
  function choose(value: string) { setAnswers({ ...answers, [focus]: value }); const next = positions.find(i => i !== focus && !answers[i]); if (next !== undefined) setFocus(next); setMessage(""); }
  function submit() {
    if (positions.some(i => !answers[i]?.trim())) { setMessage("Fill every blank before checking this passage."); return; }
    const right = positions.filter(i => [word(tokens(p)[i]), ...(p.alternatives[i] || "").split(",")].some(v => norm(v) === norm(answers[i])));
    if (!submitted) setEarned(earned + right.filter(i => !hinted.includes(i)).length);
    setSubmitted(true); setCorrect(right); setPhase("feedback"); setMessage(right.length === positions.length ? "Beautifully recalled. Take a moment with the complete passage." : "Keep growing. Read the complete passage below, then continue.");
  }
  function next() { if (index === passages.length - 1) { setPhase("done"); return; } const n = index + 1; setIndex(n); setAnswers({}); setHinted([]); setCorrect([]); setSubmitted(false); setFocus(Math.min(...passages[n].selected)); setMessage(""); setPhase("play"); }
  const bank = [...positions.map(i => ({ id: `answer-${i}`, text: word(tokens(p)[i]) })), ...p.distractors.split(",").map((v, i) => ({ id: `distractor-${i}`, text: v.trim() })).filter(v => v.text)].sort((a, b) => a.text.localeCompare(b.text) || a.id.localeCompare(b.id));
  const slots = [...draft[editing].selected].sort((a,b) => a-b);
  const slot = slots.includes(editSlot) ? editSlot : slots[0];
  function preview() { const problems = validate(draft); setErrors(problems); if (!problems.length) { const copy = clone(draft); setPassages(copy); setLevel(difficulty); reset(copy); setStep(3); } }
  return <section className={s.root} aria-label="Verse demo">
    <header className={s.header}><div><p className={s.eyebrow}>VERSE · DEMO</p><h2>{editor && step !== 3 ? "Create a reflection" : "A light for your path"}</h2></div><button className={s.quiet} onClick={() => helpDialog.current?.showModal()}>Help</button><dialog className={s.helpDialog} ref={helpDialog} aria-labelledby={helpTitle}><h3 id={helpTitle}>Help</h3><select aria-label="Help topic" value={helpTopic} onChange={e => setHelpTopic(Number(e.target.value))}>{helpTopics.map(([title],i) => <option key={title} value={i}>{title}</option>)}</select><p>{helpTopics[helpTopic][1]}</p><button className={s.primary} onClick={() => helpDialog.current?.close()}>Close help</button></dialog></header>
    {editor && <nav className={s.editorNav} aria-label="Editor steps"><select aria-label="Editor task" value={step} onChange={e => {const nextStep = Number(e.target.value);if (nextStep === 3) preview();else {setStep(nextStep);setErrors([]);}}}>{["Passage", "Blanks", "Options", "Preview"].map((label,i) => <option key={label} value={i}>{i + 1}. {label}</option>)}</select></nav>}
    {editor && step !== 3 ? <div className={s.editor}>
      {step === 0 ? <><h3>Choose a passage</h3><div className={s.pickers}><label>Passage<select value={editing} onChange={e => {setEditing(Number(e.target.value));setWordPage(0);}}>{draft.map((v,i) => <option key={v.id} value={i}>{v.reference}</option>)}</select></label><label>Translation<select value={draft[editing].translation} onChange={e => updateDraft({translation:e.target.value})}><option>KJV</option><option value="ESV">ESV — unavailable</option></select></label></div><p className={s.small}>{slots.length} blanks here · {draft.reduce((n,v) => n+v.selected.length,0)} total</p><button className={s.primary} onClick={() => setStep(1)}>Next: blanks</button></> : step === 1 ? <><h3>Choose the missing words</h3><p className={s.small}>{draft[editing].reference} · {draft[editing].translation}. Tap words to make blanks.</p><div className={s.tokenPicker}>{tokens(draft[editing]).slice(wordPage * 6, (wordPage + 1) * 6).map((t,offset) => {const i = wordPage * 6 + offset;return <button key={i} aria-pressed={slots.includes(i)} onClick={() => updateDraft({selected:slots.includes(i) ? slots.filter(v => v !== i) : [...slots,i]})}>{t}</button>;})}</div><nav className={s.wordPages} aria-label="Passage word pages"><button disabled={wordPage === 0} onClick={() => setWordPage(wordPage - 1)}>Previous</button><span>{wordPage + 1} / {Math.ceil(tokens(draft[editing]).length / 6)}</span><button disabled={(wordPage + 1) * 6 >= tokens(draft[editing]).length} onClick={() => setWordPage(wordPage + 1)}>Next</button></nav><p className={s.small}>{slots.length} blanks here · {draft.reduce((n,v) => n+v.selected.length,0)} total</p><div className={s.actions}><button className={s.primary} onClick={() => setStep(2)}>Next: options</button><button className={s.quiet} onClick={() => setStep(0)}>Back</button></div></> : <><h3>Set your options</h3><select aria-label="Option category" value={category} onChange={e => {setCategory(e.target.value);setErrors([]);}}>{[["bank","Word bank"],["hints","Hints"],["spellings","Other spellings"],["mode","Difficulty"],["pilot","Pilot"]].map(([id,label]) => <option key={id} value={id}>{label}</option>)}</select>
        {category === "bank" ? <><label>Passage<select value={editing} onChange={e => {setEditing(Number(e.target.value));setWordPage(0);}}>{draft.map((v,i) => <option key={v.id} value={i}>{v.reference}</option>)}</select></label><label>Extra word choices<input placeholder="Separate words with commas" value={draft[editing].distractors} onChange={e => updateDraft({distractors:e.target.value})}/></label></> : category === "mode" ? <><label>Difficulty<select value={difficulty} onChange={e => setDifficulty(e.target.value)}><option>Reflective</option><option>Challenging</option></select></label><p className={s.small}>Reflective: word bank. Challenging: typing.</p></> : (category === "hints" || category === "spellings") ? <><label>Blank<select value={`${editing}:${slot ?? ""}`} onChange={e => {const [pi,si]=e.target.value.split(":").map(Number);setEditing(pi);setWordPage(0);setEditSlot(si);}}>{draft.flatMap((v,pi) => [...v.selected].sort((a,b)=>a-b).map(i => <option key={`${pi}:${i}`} value={`${pi}:${i}`}>{v.reference} · {word(tokens(v)[i])} (word {i+1})</option>))}</select></label>{slot !== undefined ? (category === "hints" ? <label>Hint<input value={draft[editing].hints[slot] || ""} onChange={e => updateDraft({hints:{...draft[editing].hints,[slot]:e.target.value}})}/></label> : <label>Other spellings<input placeholder="Separate words with commas" value={draft[editing].alternatives[slot] || ""} onChange={e => updateDraft({alternatives:{...draft[editing].alternatives,[slot]:e.target.value}})}/></label>) : <p>Choose a blank in Passage first.</p>}</> : <><label className={s.check}><input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)}/> Enable pilot visibility</label><p>{enabled ? "Pilot visible · demo only" : "Draft hidden from pilot"}</p><p className={s.small}>Preview stays available. Nothing is published.</p></>}
        <div className={s.actions}><button className={s.primary} onClick={preview}>Apply & preview</button><button className={s.quiet} onClick={() => setStep(1)}>Back</button></div></>}
      <div aria-live="polite">{errors.map(e => <p className={s.error} key={e}>{e}</p>)}</div>
    </div> : <div className={s.canvas}>
      <div className={s.canvasTop}><span>{editor ? "PREVIEW · NO SCORE" : practice ? "PRACTICE" : "DEMO v1"}</span><span>{phase === "done" ? "COMPLETE" : `${index+1} / ${passages.length}`}</span></div>
      {phase === "intro" ? <div className={s.intro}><span className={s.ornament} aria-hidden="true">❧</span><h3>Complete the Scripture</h3><p>Fill the blanks in two passages.</p><label className={s.check}><input type="checkbox" checked={practice} onChange={e => setPractice(e.target.checked)}/> Practice with retries</label><button className={s.primary} onClick={() => {setPhase("play");setMessage("");}}>Start</button></div> : phase === "paused" ? <div className={s.intro}><h3>Your place is kept.</h3><button className={s.primary} onClick={() => setPhase("play")}>Resume</button></div> : phase === "done" ? <div className={s.intro}><span className={s.ornament} aria-hidden="true">✦</span><h3>Reflection complete</h3>{!editor && !practice ? <><div className={s.score}>{normalizedScore(earned,total)}<small> / 1000</small></div><p>{earned} of {total} without help.</p></> : <p>{editor ? "Preview complete. No score saved." : "Practice complete. No rank credit."}</p>}<button className={s.primary} onClick={() => reset()}>Play again</button></div> : <>
        <p className={s.reference}>{p.reference} · {p.translation}</p>
        {phase === "play" ? <><h3 className={s.sr}>Fill the blanks</h3><div className={s.verse}>{tokens(p).map((t,i) => <span key={i}>{positions.includes(i) ? <span className={s.blankWrap}><button className={`${s.blank} ${focus === i ? s.active : ""}`} aria-label={`Blank ${positions.indexOf(i)+1}${answers[i] ? `: ${answers[i]}` : ": empty"}`} aria-pressed={focus === i} onClick={() => setFocus(i)}>{answers[i] || <span className={s.blankNumber}>{positions.indexOf(i)+1}</span>}</button>{t.slice(word(t).length)}</span> : t}{" "}</span>)}</div><div className={s.bankLabel}>Blank {positions.indexOf(focus)+1} selected</div>{level === "Reflective" && <div className={s.bank}>{bank.map(v => <button key={v.id} onClick={() => choose(v.text)}>{v.text}</button>)}</div>}
          <details className={s.typeOption} open={level === "Challenging" ? true : undefined}><summary>Type instead</summary><label>Blank {positions.indexOf(focus)+1}<input value={answers[focus] || ""} onChange={e => setAnswers({...answers,[focus]:e.target.value})} placeholder="Your word" autoComplete="off"/></label></details><div className={s.tools}><button onClick={() => {setAnswers({...answers,[focus]:""});setMessage("Blank cleared.");}}>Undo</button><button onClick={() => {setHinted([...new Set([...hinted,focus])]);setMessage(p.hints[focus] || `Starts with “${word(tokens(p)[focus])[0]}”.`);}}>Hint</button><button onClick={() => {setHinted([...new Set([...hinted,focus])]);setAnswers({...answers,[focus]:word(tokens(p)[focus])});setMessage("Revealed. No credit for this blank.");}}>Reveal</button></div><div className={s.actions}><button className={s.primary} onClick={submit}>Check</button><button className={s.quiet} onClick={() => setPhase("paused")}>Pause</button></div>
        </> : <div className={s.feedback} aria-live="polite"><h3>{correct.length === positions.length ? "Well remembered" : "Keep growing"}</h3><p className={s.small}>{correct.length} of {positions.length} correct</p><blockquote>{tokens(p).map((t,i) => <span key={i}>{positions.includes(i) ? <mark className={correct.includes(i) ? s.right : s.wrong}>{t}</mark> : t}{" "}</span>)}</blockquote><p className={s.small}>{p.reference} · {p.translation}</p><div className={s.actions}><button className={s.primary} onClick={next}>{index === passages.length-1 ? "Finish" : "Next passage"}</button>{practice && correct.length < positions.length && <button className={s.quiet} onClick={() => {setPhase("play");setMessage("Try again. No rank credit.");}}>Try again</button>}</div></div>}
      </>}
      <p className={s.status} role="status" aria-live="polite">{phase !== "feedback" ? message : ""}</p><footer className={s.source}>Source: KJV · Demo only</footer>
    </div>}
  </section>;
}

