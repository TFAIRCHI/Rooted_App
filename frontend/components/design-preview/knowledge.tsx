"use client";

import { useState } from "react";
import { normalizedScore, type SimulationProps } from "./game-contract";
import styles from "./knowledge.module.css";

type Choice = { id: string; text: string };
type Question = { id: string; stem: string; choices: Choice[]; correctId: string; explanation: string; source: string; category: string; difficulty: string; sermonTag: string; interpretive: boolean; reviewed: boolean };
type Content = { questions: Question[]; permission: boolean };
const question = (id: string, stem: string, choices: string[], explanation: string, source: string, category = "Comprehension", interpretive = false): Question => ({ id, stem, choices: choices.map((text, i) => ({ id: `${id}-${i}`, text })), correctId: `${id}-0`, explanation, source, category, difficulty: "Foundational", sermonTag: interpretive ? "Illustrative teaching · treasures and trust" : "", interpretive, reviewed: !interpretive });
const fixture: Content = { permission: true, questions: [
  question("treasure", "In Matthew 6:21, where will your heart be?", ["Where your treasure is", "Where your house is", "Where your friends are", "Where your work is"], "Jesus connects the heart with what a person treasures. This question paraphrases the passage; read Matthew 6:21 for the wording.", "Matthew 6:21 · KJV (public domain)"),
  question("application", "An illustrative teaching asks us to examine what we value. Which response best applies Matthew 6:19–21?", ["Reflect on what our priorities reveal about our heart", "Assume that possessions prove spiritual maturity", "Treat the location of a house as the main lesson", "Measure faith by the number of friends we have"], "Demo interpretation: reflecting on our priorities follows the passage’s connection between treasure and the heart. This is an illustrative application, not a Scripture quotation or approved church sermon. An actual sermon question needs human review.", "Matthew 6:19–21 · passage evidence; demo interpretation", "Application", true),
  question("samaritan", "In the good Samaritan account, who acts as a neighbor to the injured man?", ["The person who shows mercy", "Only a person from his own town", "The person who passes on the other side", "The person who asks the first question"], "The response identifies the one who showed mercy. The account emphasizes acting with compassion.", "Luke 10:33–37 · KJV (public domain)"),
  question("soil", "In the parable’s explanation, what does the seed represent?", ["The word of God", "A traveler’s possessions", "The road to a village", "A farmer’s payment"], "The explanation of the parable identifies the seed as the word of God. The different soils describe different responses to it.", "Luke 8:11–15 · KJV (public domain)"),
  question("practice", "In James 1:22, what response to the word is encouraged?", ["Put it into practice", "Hear it without acting", "Keep it only for a later time", "Measure it by personal status"], "James calls readers to act on what they hear. This is a paraphrased comprehension question, not a quotation.", "James 1:22 · KJV (public domain)"),
] };

// Stable IDs, not option positions, determine correctness after this fixed shuffle.
export function knowledgeChoices(q: Question): Choice[] {
  let seed = [...q.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 73);
  const choices = [...q.choices];
  for (let i = choices.length - 1; i > 0; i--) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; const j = seed % (i + 1); [choices[i], choices[j]] = [choices[j], choices[i]]; }
  return choices;
}
export function validateKnowledge(content: Content): string[] {
  const errors: string[] = [];
  if (content.questions.length < 5 || content.questions.length > 10) errors.push("Use 5–10 questions for a complete challenge.");
  if (!content.permission) errors.push("Confirm translation and content permissions before previewing edited content.");
  content.questions.forEach((q, i) => {
    const prefix = `Question ${i + 1}: `;
    if (![q.stem, q.explanation, q.source, q.category, q.difficulty].every(v => v.trim())) errors.push(prefix + "add a stem, explanation, source citation, category and difficulty.");
    if (q.choices.length < 3 || q.choices.length > 4 || q.choices.some(c => !c.text.trim())) errors.push(prefix + "provide 3–4 nonempty choices.");
    if (new Set(q.choices.map(c => c.text.trim().toLocaleLowerCase())).size !== q.choices.length) errors.push(prefix + "choices must be unique.");
    if (q.choices.filter(c => c.id === q.correctId).length !== 1) errors.push(prefix + "choose exactly one correct answer.");
    if (q.interpretive && !q.reviewed) errors.push(prefix + "record human review of this interpretation.");
  });
  return errors;
}
const copy = (content: Content): Content => ({ ...content, questions: content.questions.map(q => ({ ...q, choices: q.choices.map(c => ({ ...c })) })) });

export function KnowledgeSimulation({ editor = false }: SimulationProps) {
  const [content, setContent] = useState<Content>(() => copy(fixture));
  const [draft, setDraft] = useState<Content>(() => copy(fixture));
  const [errors, setErrors] = useState<string[]>([]);
  const [editing, setEditing] = useState(0);
  const [phase, setPhase] = useState<"intro" | "play" | "results">("intro");
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState("");
  const [answers, setAnswers] = useState<(string | null)[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [notice, setNotice] = useState("");
  const [hint, setHint] = useState(false);
  const [previewNotice, setPreviewNotice] = useState("");
  const q = content.questions[index];
  const current = draft.questions[editing];
  const correct = answers.reduce((n, answer, i) => n + (answer === content.questions[i]?.correctId ? 1 : 0), 0);
  function restart() { setPhase("intro"); setIndex(0); setSelected(""); setAnswers([]); setSubmitted(false); setNotice(""); setHint(false); }
  function commit(skip = false) {
    if (submitted) return;
    if (!selected && !skip) { setNotice("Choose an answer before checking it, or leave this question unanswered."); return; }
    setAnswers(prev => [...prev, skip ? null : selected]); setSubmitted(true);
    setNotice(skip ? "Unanswered · 0 points. You can still explore the explanation." : selected === q.correctId ? "Correct · 1 point. Read why below." : "Not quite · 0 points. Read the explanation below.");
  }
  function next() { if (index === content.questions.length - 1) { setPhase("results"); return; } setIndex(index + 1); setSelected(""); setSubmitted(false); setNotice(""); setHint(false); }
  function update(patch: Partial<Question>) { setDraft(prev => ({ ...prev, questions: prev.questions.map((item, i) => i === editing ? { ...item, ...patch } : item) })); }
  function move(direction: number) { const target = editing + direction; if (target < 0 || target >= draft.questions.length) return; const questions = [...draft.questions]; [questions[editing], questions[target]] = [questions[target], questions[editing]]; setDraft({ ...draft, questions }); setEditing(target); }
  function apply() { const problems = validateKnowledge(draft); setErrors(problems); if (problems.length) { setPreviewNotice("Preview not updated. Resolve the validation messages."); return; } setContent(copy(draft)); restart(); setPreviewNotice("Edited challenge loaded. Start the playable preview below to try right and wrong answers."); }

  return <section className={styles.root} aria-label="Knowledge demonstration">
    <header className={styles.masthead}><span className={styles.eyebrow}>THE STUDY DESK / 02</span><span className={styles.badge}>DEMO · LOCAL ONLY</span></header>
    <div className={styles.title}><div><p className={styles.kicker}>Understand. Reflect. Apply.</p><h2>Bible Knowledge</h2></div><span className={styles.seal} aria-hidden="true">K<span>STUDY NOTES</span></span></div>
    <p className={styles.provenance}>Illustrative content · paraphrased Scripture questions with cited passage evidence. Proposed visual design; no church approval or live rank.</p>

    {editor && <details className={styles.editor} open><summary>Content workshop <span>Manual editor + playable preview</span></summary><div className={styles.editorGrid}>
      <nav aria-label="Question editor list" className={styles.questionList}>{draft.questions.map((item, i) => <button key={item.id} type="button" aria-current={editing === i ? "true" : undefined} onClick={() => setEditing(i)}>{String(i + 1).padStart(2, "0")} <span>{item.stem || "Untitled question"}</span></button>)}<button type="button" disabled={draft.questions.length >= 10} onClick={() => { const id = `manual-${Date.now()}`; setDraft({ ...draft, questions: [...draft.questions, question(id, "", ["", "", ""], "", "")] }); setEditing(draft.questions.length); }}>+ Add question</button></nav>
      <div className={styles.fields}><div className={styles.toolbar}><strong>Question {editing + 1} / {draft.questions.length}</strong><button type="button" onClick={() => move(-1)} disabled={!editing}>Move up</button><button type="button" onClick={() => move(1)} disabled={editing === draft.questions.length - 1}>Move down</button><button type="button" disabled={draft.questions.length <= 1} onClick={() => { setDraft({ ...draft, questions: draft.questions.filter((_, i) => i !== editing) }); setEditing(Math.max(0, editing - 1)); }}>Remove</button></div>
        <label>Question stem<textarea value={current.stem} onChange={e => update({ stem: e.target.value })} /></label>
        <fieldset><legend>Choices · select the single correct answer</legend>{current.choices.map((choice, i) => <div key={choice.id} className={styles.choiceEdit}><input type="radio" name="knowledge-correct" aria-label={`Choice ${i + 1} is correct`} checked={current.correctId === choice.id} onChange={() => update({ correctId: choice.id })} /><input aria-label={`Choice ${i + 1} text`} value={choice.text} onChange={e => update({ choices: current.choices.map(c => c.id === choice.id ? { ...c, text: e.target.value } : c) })} />{current.choices.length === 4 && <button type="button" aria-label={`Remove choice ${i + 1}`} onClick={() => update({ choices: current.choices.filter(c => c.id !== choice.id), correctId: current.correctId === choice.id ? "" : current.correctId })}>×</button>}</div>)}{current.choices.length < 4 && <button type="button" onClick={() => update({ choices: [...current.choices, { id: `${current.id}-choice-${Date.now()}`, text: "" }] })}>+ Fourth choice</button>}</fieldset>
        <label>Explanation<textarea value={current.explanation} onChange={e => update({ explanation: e.target.value })} /></label><label>Source citation<input value={current.source} onChange={e => update({ source: e.target.value })} /></label>
        <div className={styles.twoFields}><label>Category<input value={current.category} onChange={e => update({ category: e.target.value })} /></label><label>Difficulty<select value={current.difficulty} onChange={e => update({ difficulty: e.target.value })}><option>Foundational</option><option>Intermediate</option><option>Advanced</option></select></label></div>
        <label>Sermon-linked tag (optional)<input value={current.sermonTag} onChange={e => update({ sermonTag: e.target.value })} /></label><label className={styles.check}><input type="checkbox" checked={current.interpretive} onChange={e => update({ interpretive: e.target.checked, reviewed: false })} />Contains interpretive teaching</label>{current.interpretive && <label className={styles.check}><input type="checkbox" checked={current.reviewed} onChange={e => update({ reviewed: e.target.checked })} />A human reviewer has checked this interpretation (demo attestation)</label>}
      </div></div><label className={styles.check}><input type="checkbox" checked={draft.permission} onChange={e => setDraft({ ...draft, permission: e.target.checked })} />I confirm permission to use this translation/content. Built-in paraphrases cite public-domain KJV passages.</label><p className={styles.small}>The built-in application is explicitly unapproved demo interpretation. Editing requires review attestation; this never publishes or approves church content.</p><button className={styles.primary} type="button" onClick={apply}>Validate & load playable preview</button><div aria-live="polite">{errors.length > 0 && <ul className={styles.errors}>{errors.map(error => <li key={error}>{error}</li>)}</ul>}<p>{previewNotice}</p></div></details>}

    <div className={styles.canvas}>
      <div className={styles.trail} aria-label={`${phase === "intro" ? 0 : phase === "results" ? content.questions.length : index + 1} of ${content.questions.length} questions`}>{content.questions.map((item, i) => <span key={item.id} className={i < answers.length ? styles.done : phase === "play" && i === index ? styles.active : ""}>{i < answers.length ? "✓" : String(i + 1).padStart(2, "0")}</span>)}</div>
      {phase === "intro" && <div className={styles.intro}><span className={styles.eyebrow}>YOUR NEXT STUDY EXPEDITION</span><h3>A little deeper<br />into the Word.</h3><p>Explore {content.questions.length} questions at your own pace. Choose one answer, check it, then discover the explanation and passage behind it.</p><div className={styles.facts}><span><strong>{content.questions.length}</strong> questions</span><span><strong>No clock</strong> take your time</span><span><strong>1,000</strong> possible points</span></div><button type="button" className={styles.primary} onClick={() => setPhase("play")}>Begin the study <span aria-hidden="true"></span></button><p className={styles.small}>One committed answer per question. Correct = 1; incorrect or unanswered = 0. Score = round(1,000 × correct ÷ total). No speed, streak or difficulty bonus.</p></div>}
      {phase === "play" && <div className={styles.playGrid}><div className={styles.questionCard}><p className={styles.kicker}>QUESTION {String(index + 1).padStart(2, "0")} / {content.questions.length} <span>· {q.difficulty}</span></p><h3>{q.stem}</h3><fieldset className={styles.options} disabled={submitted}><legend className={styles.srOnly}>Choose one answer. Use arrow keys to move between options.</legend>{knowledgeChoices(q).map((choice, i) => <label key={choice.id} className={`${styles.option} ${submitted && choice.id === q.correctId ? styles.correct : submitted && choice.id === selected ? styles.incorrect : ""}`}><input type="radio" name="knowledge-answer" value={choice.id} checked={selected === choice.id} onChange={() => { setSelected(choice.id); setNotice(""); }} /><span className={styles.letter} aria-hidden="true">{String.fromCharCode(65 + i)}</span><span>{choice.text}{submitted && choice.id === q.correctId && <strong className={styles.stateLabel}>Correct answer</strong>}{submitted && choice.id === selected && choice.id !== q.correctId && <strong className={styles.stateLabel}>Your answer · incorrect</strong>}</span></label>)}</fieldset><div className={styles.actions}>{submitted ? <button type="button" className={styles.primary} onClick={next}>{index === content.questions.length - 1 ? "See study results" : "Next question"} </button> : <><button type="button" className={styles.primary} onClick={() => commit()}>Check answer</button><button type="button" className={styles.secondary} onClick={() => commit(true)}>Leave unanswered</button></>}</div><p className={styles.feedback} role="status">{notice}</p></div><aside className={styles.reference}><span className={styles.eyebrow}>IN THE MARGINS</span><h4>{submitted ? "The passage behind it" : "Room for reflection"}</h4>{submitted ? <><p className={styles.source}>{q.source}</p><p>{q.explanation}</p>{q.sermonTag && <p className={styles.note}>{q.sermonTag}<br />{q.interpretive ? "Interpretive application · demo only" : "Sermon-linked content"}</p>}<p className={styles.small}>Answer locked. Continue when you are ready.</p></> : <><p>Consider each choice. Your explanation opens after you commit an answer.</p><button type="button" className={styles.secondary} onClick={() => setHint(true)} disabled={hint}>Show passage hint</button>{hint && <p role="status" className={styles.source}>{q.source}<br /><span className={styles.small}>Reference only. No score deduction.</span></p>}</>}</aside></div>}
      {phase === "results" && <div className={styles.results}><span className={styles.eyebrow}>STUDY COMPLETE</span><h3>Keep what you learned.</h3><div className={styles.score}>{normalizedScore(correct, content.questions.length)}<span>/ 1,000</span></div><p>{correct} of {content.questions.length} correct · {answers.filter(a => a === null).length} unanswered</p><p className={styles.small}>Demo score only. No leaderboard position is assigned. Memory practice self-reports are separate and never contribute to this comprehension score.</p><details className={styles.review}><summary>Open your study notes</summary>{content.questions.map((item, i) => <article key={item.id}><strong>{i + 1}. {item.stem}</strong><p>{answers[i] === item.correctId ? "Correct" : answers[i] === null ? "Unanswered" : "Incorrect"} · Answer: {item.choices.find(c => c.id === item.correctId)?.text}</p><p>{item.explanation}</p><p className={styles.source}>{item.source}</p></article>)}</details><button type="button" className={styles.primary} onClick={restart}>Study again </button></div>}
    </div><footer className={styles.footer}>KNOWLEDGE / DEMO FIXTURE v1 <span>Browser-local preview · no saved progress</span></footer>
  </section>;
}
