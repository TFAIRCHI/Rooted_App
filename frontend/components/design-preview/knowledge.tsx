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
  const [step, setStep] = useState<"question" | "details" | "order" | "answers" | "source" | "explanation" | "review" | "issues" | "preview">("question");
  const [choiceIndex, setChoiceIndex] = useState(0);
  const [helpPage, setHelpPage] = useState<number | null>(null);
  const [errorIndex, setErrorIndex] = useState(0);
  const [reviewIndex, setReviewIndex] = useState<number | null>(null);
  const [reviewPart, setReviewPart] = useState<"answer" | "explanation" | "source">("answer");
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
  const reviewedQuestion = reviewIndex === null ? null : content.questions[reviewIndex];
  const choice = current.choices[Math.min(choiceIndex, current.choices.length - 1)];
  const helpPages = [
    "Choose one answer, then check it. Checked answers are locked. There is no timer. Arrow keys move between answers. Hints have no penalty.",
    "Correct answers earn 1; wrong or skipped answers earn 0. Score = round(1,000 × correct ÷ total). No speed, streak or difficulty bonus. Memory self-reports are separate.",
    "Demo fixture v1 cites public-domain KJV passages. The application question is an illustrative interpretation, not an approved church sermon. Everything stays in this session; no rank or saved progress.",
    ...(editor ? ["Edit 5–10 questions, each with 3–4 unique answers and one correct answer. Review interpretations and confirm content permissions. These are local demo checks; nothing is published. Play preview applies valid edits."] : []),
  ];
  const correct = answers.reduce((n, answer, i) => n + (answer === content.questions[i]?.correctId ? 1 : 0), 0);
  function restart() { setPhase("intro"); setIndex(0); setSelected(""); setAnswers([]); setSubmitted(false); setNotice(""); setHint(false); setReviewIndex(null); setReviewPart("answer"); }
  function commit(skip = false) {
    if (submitted) return;
    if (!selected && !skip) { setNotice("Choose an answer or skip this question."); return; }
    setAnswers(prev => [...prev, skip ? null : selected]); setSubmitted(true);
    setNotice(skip ? "Unanswered" : selected === q.correctId ? "Correct" : "Incorrect");
  }
  function next() { if (index === content.questions.length - 1) { setPhase("results"); return; } setIndex(index + 1); setSelected(""); setSubmitted(false); setNotice(""); setHint(false); }
  function update(patch: Partial<Question>) { setDraft(prev => ({ ...prev, questions: prev.questions.map((item, i) => i === editing ? { ...item, ...patch } : item) })); }
  function move(direction: number) { const target = editing + direction; if (target < 0 || target >= draft.questions.length) return; const questions = [...draft.questions]; [questions[editing], questions[target]] = [questions[target], questions[editing]]; setDraft({ ...draft, questions }); setEditing(target); }
  function apply() { const problems = validateKnowledge(draft); setErrors(problems); setErrorIndex(0); if (problems.length) { setPreviewNotice("Fix this before previewing."); setStep("issues"); return; } setContent(copy(draft)); restart(); setPreviewNotice(""); setStep("preview"); }

  return <section className={styles.root} aria-label="Knowledge demonstration">
    <header className={styles.header}><h2>Bible Knowledge <span>Demo</span></h2><button type="button" onClick={() => setHelpPage(helpPage === null ? 0 : null)}>{helpPage === null ? 'Help' : 'Close help'}</button></header>
    {helpPage !== null ? <div className={styles.helpPage}><h3>Help {helpPage + 1} of {helpPages.length}</h3><p>{helpPages[helpPage]}</p><div className={styles.toolbar}><button type="button" disabled={helpPage === 0} onClick={() => setHelpPage(helpPage - 1)}>Back</button><button type="button" disabled={helpPage === helpPages.length - 1} onClick={() => setHelpPage(helpPage + 1)}>Next</button></div></div> : <>
    {editor && <>
      <label className={styles.taskSelect}>Editor task<select value={step} onChange={e => { const task = e.target.value as typeof step; if (task === 'preview') apply(); else setStep(task); }}><option value="question">Question</option><option value="details">Question details</option><option value="order">Question order</option><option value="answers">Answers</option><option value="source">Source</option><option value="explanation">Explanation</option><option value="review">Review & permission</option>{errors.length > 0 && <option value="issues">Preview checks</option>}<option value="preview">Play preview</option></select></label>
      {step !== 'preview' && step !== 'issues' && <div className={styles.editor}>
        <label className={styles.questionSelect}>Edit question<select value={editing} onChange={e => { setEditing(Number(e.target.value)); setChoiceIndex(0); }}>{draft.questions.map((item, i) => <option key={item.id} value={i}>Question {i + 1}</option>)}</select></label>
        {step === 'question' && <div className={styles.fields}>
          <label>Question<textarea rows={3} value={current.stem} onChange={e => update({ stem: e.target.value })} /></label>
          <button className={styles.primary} type="button" onClick={() => setStep('answers')}>Next: answers</button>
        </div>}
        {step === 'details' && <div className={styles.fields}><label>Category<input value={current.category} onChange={e => update({ category: e.target.value })} /></label><label>Difficulty<select value={current.difficulty} onChange={e => update({ difficulty: e.target.value })}><option>Foundational</option><option>Intermediate</option><option>Advanced</option></select></label><label>Sermon tag (optional)<input value={current.sermonTag} onChange={e => update({ sermonTag: e.target.value })} /></label></div>}
        {step === 'order' && <div className={styles.fields}><p>Question {editing + 1} of {draft.questions.length}</p><div className={styles.toolbar}><button type="button" onClick={() => move(-1)} disabled={!editing}>Move up</button><button type="button" onClick={() => move(1)} disabled={editing === draft.questions.length - 1}>Move down</button><button type="button" disabled={draft.questions.length <= 1} onClick={() => { setDraft({ ...draft, questions: draft.questions.filter((_, i) => i !== editing) }); setEditing(Math.max(0, editing - 1)); setChoiceIndex(0); }}>Remove question</button><button type="button" disabled={draft.questions.length >= 10} onClick={() => { const id = `manual-${Date.now()}`; setDraft({ ...draft, questions: [...draft.questions, question(id, '', ['', '', ''], '', '')] }); setEditing(draft.questions.length); setChoiceIndex(0); setStep('question'); }}>Add question</button></div></div>}
        {step === 'answers' && <div className={styles.fields}><label>Edit answer<select value={Math.min(choiceIndex, current.choices.length - 1)} onChange={e => setChoiceIndex(Number(e.target.value))}>{current.choices.map((item, i) => <option key={item.id} value={i}>Answer {i + 1}{item.id === current.correctId ? ' (correct)' : ''}</option>)}</select></label><label>Answer text<textarea rows={2} value={choice.text} onChange={e => update({ choices: current.choices.map(c => c.id === choice.id ? { ...c, text: e.target.value } : c) })} /></label><label className={styles.check}><input type="radio" name="knowledge-correct" checked={current.correctId === choice.id} onChange={() => update({ correctId: choice.id })} />This is the correct answer</label><div className={styles.toolbar}>{current.choices.length === 4 && <button type="button" onClick={() => { update({ choices: current.choices.filter(c => c.id !== choice.id), correctId: current.correctId === choice.id ? '' : current.correctId }); setChoiceIndex(0); }}>Remove answer</button>}{current.choices.length < 4 && <button type="button" onClick={() => { update({ choices: [...current.choices, { id: `${current.id}-choice-${Date.now()}`, text: '' }] }); setChoiceIndex(current.choices.length); }}>Add answer</button>}</div></div>}
        {step === 'source' && <div className={styles.fields}><label>Source<textarea rows={2} value={current.source} onChange={e => update({ source: e.target.value })} /></label><label className={styles.check}><input type="checkbox" checked={current.interpretive} onChange={e => update({ interpretive: e.target.checked, reviewed: false })} />Interpretive teaching</label><button type="button" onClick={() => setStep('explanation')}>Next: explanation</button></div>}
        {step === 'explanation' && <div className={styles.fields}><label>Explanation<textarea rows={4} value={current.explanation} onChange={e => update({ explanation: e.target.value })} /></label><button type="button" onClick={() => setStep('review')}>Next: review</button></div>}
        {step === 'review' && <div className={styles.fields}>{current.interpretive ? <label className={styles.check}><input type="checkbox" checked={current.reviewed} onChange={e => update({ reviewed: e.target.checked })} />Human review complete</label> : <p>This question has no interpretation to review.</p>}<label className={styles.check}><input type="checkbox" checked={draft.permission} onChange={e => setDraft({ ...draft, permission: e.target.checked })} />I have permission to use this content and translation.</label><button className={styles.primary} type="button" onClick={apply}>Play preview</button></div>}
      </div>}
      {step === 'issues' && (errors.length > 0 || previewNotice) && <div className={styles.errors} role="status"><p>{previewNotice}</p><p>Issue {errorIndex + 1} of {errors.length}: {errors[errorIndex]}</p><button type="button" onClick={() => { const match = errors[errorIndex]?.match(/^Question (\d+):/); if (match) setEditing(Number(match[1]) - 1); setChoiceIndex(0); setStep(errors[errorIndex]?.includes("review") || errors[errorIndex]?.includes("permissions") ? "review" : "question"); }}>Edit this item</button>{errors.length > 1 && <div className={styles.toolbar}><button type="button" disabled={!errorIndex} onClick={() => setErrorIndex(errorIndex - 1)}>Previous issue</button><button type="button" disabled={errorIndex === errors.length - 1} onClick={() => setErrorIndex(errorIndex + 1)}>Next issue</button></div>}</div>}
    </>}
    {(!editor || step === 'preview') && <div className={styles.canvas}>
      {phase === 'intro' && <div className={styles.intro}><h3>Ready to begin?</h3><p>{content.questions.length} questions. Choose an answer, then read its source.</p><button type="button" className={styles.primary} onClick={() => setPhase('play')}>Start</button></div>}
      {phase === 'play' && <div className={styles.questionCard}><p className={styles.progress}>Question {index + 1} of {content.questions.length}</p><h3>{q.stem}</h3>
        {!submitted && <><fieldset className={styles.options}><legend className={styles.srOnly}>Choose one answer. Use arrow keys to move between options.</legend>{knowledgeChoices(q).map(choice => <label key={choice.id} className={styles.option}><input type="radio" name="knowledge-answer" value={choice.id} checked={selected === choice.id} onChange={() => { setSelected(choice.id); setNotice(''); }} /><span>{choice.text}</span></label>)}</fieldset><div className={styles.actions}><button type="button" className={styles.primary} onClick={() => commit()}>Check answer</button><button type="button" onClick={() => commit(true)}>Skip</button><button type="button" onClick={() => setHint(true)} disabled={hint}>Hint</button></div>{hint && <p role="status" className={styles.source}>{q.source}</p>}{notice && <p className={styles.feedback} role="status">{notice}</p>}</>}
        {submitted && <div className={`${styles.answer} ${selected === q.correctId ? styles.correct : styles.incorrect}`}><p className={styles.feedback} role="status">{notice}</p>{selected && selected !== q.correctId && <p>Your answer: {q.choices.find(choice => choice.id === selected)?.text}</p>}<p><strong>Correct answer:</strong> {q.choices.find(choice => choice.id === q.correctId)?.text}</p><p className={styles.source}>{q.source}</p><details className={styles.explanation}><summary>Why this answer?</summary><p>{q.explanation}</p>{q.sermonTag && <p>{q.sermonTag}{q.interpretive && ' · Demo interpretation'}</p>}</details><button type="button" className={styles.primary} onClick={next}>{index === content.questions.length - 1 ? 'Results' : 'Next question'}</button></div>}
      </div>}
      {phase === 'results' && <div className={styles.results}>{reviewIndex === null || !reviewedQuestion ? <><h3>Study complete</h3><div className={styles.score}>{normalizedScore(correct, content.questions.length)}<span>/ 1,000</span></div><p>{correct} of {content.questions.length} correct · {answers.filter(a => a === null).length} skipped</p><div className={styles.toolbar}><button type="button" onClick={() => { setReviewIndex(0); setReviewPart('answer'); }}>Review answers</button><button type="button" className={styles.primary} onClick={restart}>Play again</button></div></> : <div className={styles.fields}><label>Review question<select value={reviewIndex} onChange={e => setReviewIndex(Number(e.target.value))}>{content.questions.map((item, i) => <option key={item.id} value={i}>Question {i + 1}</option>)}</select></label><label>Review section<select value={reviewPart} onChange={e => setReviewPart(e.target.value as typeof reviewPart)}><option value="answer">Answer</option><option value="explanation">Explanation</option><option value="source">Source</option></select></label><article aria-live="polite">{reviewPart === 'answer' ? <><strong>{reviewedQuestion.stem}</strong><p>{answers[reviewIndex] === reviewedQuestion.correctId ? 'Correct' : answers[reviewIndex] === null ? 'Skipped' : 'Incorrect'} · Answer: {reviewedQuestion.choices.find(c => c.id === reviewedQuestion.correctId)?.text}</p></> : reviewPart === 'explanation' ? <p>{reviewedQuestion.explanation}</p> : <p className={styles.source}>{reviewedQuestion.source}</p>}</article><button type="button" onClick={() => setReviewIndex(null)}>Back to results</button></div>}</div>}
    </div>}
    </>}
  </section>;
}
