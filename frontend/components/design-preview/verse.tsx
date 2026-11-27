"use client";

import { useState } from "react";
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
  const [draft, setDraft] = useState(() => clone(FIXTURE));
  const [passages, setPassages] = useState(() => clone(FIXTURE));
  const [editing, setEditing] = useState(0);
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
  return <section className={s.root} aria-label="Verse Scripture recall demonstration">
    <header className={s.header}><div><p className={s.eyebrow}>SCRIPTURE RECALL · DEMO</p><h2>Let the Word take root.</h2><p>A quiet moment to remember what guides you.</p></div><span className={s.seal} aria-hidden="true">✦</span></header>
    {editor && <details className={s.editor} open><summary>Content studio <span>Manual editor · playable preview</span></summary><div className={s.editorGrid}>
      <div><label>Translation<select value={draft[editing].translation} onChange={e => updateDraft({ translation: e.target.value })}><option>KJV</option><option value="ESV">ESV — unavailable in this fixture</option></select></label><label>Passage<select value={editing} onChange={e => setEditing(Number(e.target.value))}>{draft.map((v, i) => <option key={v.id} value={i}>{v.reference}</option>)}</select></label><label>Difficulty<select value={difficulty} onChange={e => setDifficulty(e.target.value)}><option>Reflective</option><option>Challenging</option></select></label><p className={s.small}>Select words in the canonical text to mark blanks. Positions are distinct, so repeated words remain usable.</p></div>
      <div><p className={s.eyebrow}>SELECT BLANK WORDS · {draft[editing].reference}</p><div className={s.tokenPicker}>{tokens(draft[editing]).map((t, i) => <button type="button" key={i} aria-pressed={draft[editing].selected.includes(i)} onClick={() => updateDraft({ selected: draft[editing].selected.includes(i) ? draft[editing].selected.filter(v => v !== i) : [...draft[editing].selected, i] })}>{t}</button>)}</div><label>Distractors (comma separated)<input value={draft[editing].distractors} onChange={e => updateDraft({ distractors: e.target.value })} /></label>{[...draft[editing].selected].sort((a,b) => a-b).map(i => <div className={s.slotEditor} key={i}><strong>Word {i + 1}: {word(tokens(draft[editing])[i])}</strong><label>Hint<input value={draft[editing].hints[i] || ""} onChange={e => updateDraft({ hints: { ...draft[editing].hints, [i]: e.target.value } })} /></label><label>Accepted spellings (comma separated)<input value={draft[editing].alternatives[i] || ""} onChange={e => updateDraft({ alternatives: { ...draft[editing].alternatives, [i]: e.target.value } })} /></label></div>)}</div>
    </div><label className={s.check}><input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} /> Simulate published pilot gate</label><p className={s.small}>{enabled ? "Pilot visibility enabled in this browser demo." : "Draft hidden from the simulated pilot."} No publication occurs. Preview is always available to this editor.</p><button className={s.primary} onClick={() => { const problems = validate(draft); setErrors(problems); if (!problems.length) { const copy = clone(draft); setPassages(copy); setLevel(difficulty); reset(copy); setMessage("Edited content applied. Start the playable preview below."); } }}>Apply & restart preview</button><div aria-live="polite">{errors.map(e => <p className={s.error} key={e}>{e}</p>)}</div></details>}
    <div className={s.layout}><div className={s.canvas}>
      <div className={s.canvasTop}><span>{editor ? "EDITOR PREVIEW · NO SCORE" : practice ? "PRACTICE · NO RANK CREDIT" : "DAILY REFLECTION · DEMO v1"}</span><span>{phase === "done" ? "COMPLETE" : `${String(index + 1).padStart(2, "0")} / ${String(passages.length).padStart(2, "0")}`}</span></div>
      {phase === "intro" ? <div className={s.intro}><span className={s.ornament}>❧</span><h3>A light for your path</h3><p>Restore the missing words in two passages. Select a blank, then choose a word or type your answer. You may undo before checking.</p><p className={s.small}>Each first correct, unhinted answer earns one unit. A hint, reveal, or first wrong answer earns zero for that blank.</p><label className={s.check}><input type="checkbox" checked={practice} onChange={e => setPractice(e.target.checked)} /> Practice with retries</label><button className={s.primary} onClick={() => { setPhase("play"); setMessage(""); }}>Begin reflection <span aria-hidden="true"></span></button></div> : phase === "paused" ? <div className={s.intro}><h3>Your place is kept.</h3><p>Your answers and hints remain here while this demo stays mounted.</p><button className={s.primary} onClick={() => setPhase("play")}>Resume passage</button></div> : phase === "done" ? <div className={s.intro}><span className={s.ornament}>✦</span><p className={s.eyebrow}>REFLECTION COMPLETE</p><h3>Carry the words with you.</h3>{!editor && !practice ? <><div className={s.score}>{normalizedScore(earned, total)}<small> / 1000</small></div><p>{earned} of {total} first answers correct without help.</p></> : <p>{editor ? "Preview complete. Editor play creates no score." : "Practice complete. Keep returning to these words."}</p>}<button className={s.primary} onClick={() => reset()}>Reflect again</button></div> : <>
        <p className={s.reference}>{p.reference} <span>· {p.translation}</span></p><h3 className={s.sr}>Complete the Scripture passage</h3><div className={s.verse}>{tokens(p).map((t, i) => <span key={i}>{positions.includes(i) ? <span className={s.blankWrap}><button className={`${s.blank} ${focus === i ? s.active : ""} ${phase === "feedback" ? correct.includes(i) ? s.right : s.wrong : ""}`} disabled={phase === "feedback"} aria-label={`Blank ${positions.indexOf(i) + 1}${answers[i] ? `: ${answers[i]}` : ": empty"}`} aria-pressed={focus === i} onClick={() => setFocus(i)}>{answers[i] || <span className={s.blankNumber}>{positions.indexOf(i) + 1}</span>}</button>{t.slice(word(t).length)}</span> : t}{" "}</span>)}</div>
        {phase === "play" ? <><div className={s.bankLabel}><span>YOUR WORD BANK</span><span>Blank {positions.indexOf(focus) + 1} selected</span></div>{level === "Reflective" ? <div className={s.bank}>{bank.map(v => <button key={v.id} onClick={() => choose(v.text)}>{v.text}<span aria-hidden="true">＋</span></button>)}</div> : <p className={s.small}>Challenging mode: recall each word by typing. Hints and reveals remain available.</p>}<label className={s.typed}>Or type into blank {positions.indexOf(focus) + 1}<input value={answers[focus] || ""} onChange={e => setAnswers({ ...answers, [focus]: e.target.value })} placeholder="Recall a word…" autoComplete="off" /></label><div className={s.tools}><button onClick={() => { setAnswers({ ...answers, [focus]: "" }); setMessage("Selected blank cleared."); }}>Undo selected</button><button onClick={() => { setHinted([...new Set([...hinted, focus])]); setMessage(p.hints[focus] || `This word begins with “${word(tokens(p)[focus])[0]}”.`); }}>Give me a hint</button><button onClick={() => { setHinted([...new Set([...hinted, focus])]); setAnswers({ ...answers, [focus]: word(tokens(p)[focus]) }); setMessage("Word revealed. This blank earns no demo rank credit."); }}>Reveal word</button></div><div className={s.actions}><button className={s.primary} onClick={submit}>Check passage <span aria-hidden="true"></span></button><button className={s.quiet} onClick={() => setPhase("paused")}>Pause</button></div></> : <div className={s.feedback}><p className={s.eyebrow}>{correct.length === positions.length ? "WELL REMEMBERED" : "A MOMENT TO LEARN"} · {correct.length}/{positions.length} CORRECT</p><blockquote>{p.text}</blockquote><cite>{p.reference} · {p.translation}</cite><div className={s.actions}><button className={s.primary} onClick={next}>{index === passages.length - 1 ? "Finish reflection" : "Next passage"} </button>{practice && correct.length < positions.length && <button className={s.quiet} onClick={() => { setPhase("play"); setMessage("Try again. Practice retries carry no rank credit."); }}>Try passage again</button>}</div></div>}
      </>}
      <p className={s.status} role="status" aria-live="polite">{message}</p>
    </div><aside className={s.aside}><p className={s.eyebrow}>A LITTLE STILLNESS</p><h3>Read. Remember.<br />Let it settle.</h3><p>There is no timer here. Give each word the space it deserves.</p><div className={s.rule} /><p className={s.eyebrow}>HOW THIS DEMO WORKS</p><p>First correct + no hint = 1 unit.<br />A hint, reveal or wrong first try = 0.</p><p className={s.small}>Score = rounded 1000 × earned units ÷ all blanks. Example: 2 of 4 = 500. Practice and editor previews carry no rank credit.</p><div className={s.source}><strong>Source & provenance</strong><p>Supplied public-domain KJV passages. Immutable browser fixture v1; edits create a separate preview snapshot.</p><p>No live scores, accounts or publication. This is a Scripture recall game; memory self-report is a separate activity.</p><span>PROPOSED DESIGN · DEMO ONLY</span></div></aside></div>
  </section>;
}

