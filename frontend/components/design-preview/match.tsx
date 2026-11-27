"use client";

import { useState } from "react";
import { normalizedScore, type SimulationProps } from "./game-contract";
import styles from "./match.module.css";

type Pair = { id: string; left: string; right: string; reference: string; explanation: string };
const FIXTURE: Pair[] = [
  { id: "shepherd", left: "Psalm 23:1", right: "The Lord as shepherd", reference: "Psalm 23:1", explanation: "The psalm describes the Lord as a shepherd who provides for his flock." },
  { id: "guidance", left: "Psalm 119:105", right: "God's Word as guidance", reference: "Psalm 119:105", explanation: "The image of a lamp and a light describes guidance for our steps." },
  { id: "light", left: "Matthew 5:14", right: "Light of the world", reference: "Matthew 5:14", explanation: "Jesus calls his listeners the light of the world." },
  { id: "life", left: "John 6:68", right: "Words of eternal life", reference: "John 6:68", explanation: "Peter recognizes that Jesus has the words of eternal life." },
];
const clean = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();
function validate(pairs: Pair[]) {
  const errors: string[] = [];
  if (pairs.length < 4 || pairs.length > 8) errors.push("Use 4–8 pairs.");
  for (const field of ["id", "left", "right"] as const) {
    if (new Set(pairs.map(pair => clean(pair[field]))).size !== pairs.length) errors.push(`Each ${field === "id" ? "pair name" : field === "left" ? "passage" : "meaning"} must be different from the others.`);
  }
  pairs.forEach((pair, index) => {
    if (Object.values(pair).some(value => !value.trim())) errors.push(`Pair ${index + 1}: complete every field.`);
    if (Object.values(pair).some(value => value.length > 280)) errors.push(`Pair ${index + 1}: keep each field within 280 characters.`);
  });
  return errors;
}
const orderFor = (pairs: Pair[], offset = 0) => pairs.map((_, index) => pairs[(index + 2 + offset) % pairs.length].id);

export function MatchSimulation({ editor = false }: SimulationProps) {
  const [pairs, setPairs] = useState<Pair[]>(FIXTURE);
  const [draft, setDraft] = useState<Pair[]>(FIXTURE.map(pair => ({ ...pair })));
  const [started, setStarted] = useState(false);
  const [left, setLeft] = useState<string | null>(null);
  const [right, setRight] = useState<string | null>(null);
  const [matched, setMatched] = useState<string[]>([]);
  const [attempts, setAttempts] = useState<Record<string, number>>({});
  const [firstCorrect, setFirstCorrect] = useState<string[]>([]);
  const [rightOrder, setRightOrder] = useState(() => orderFor(FIXTURE));
  const [shuffle, setShuffle] = useState(0);
  const [message, setMessage] = useState("Choose a pair.");
  const [tone, setTone] = useState<"neutral" | "correct" | "wrong">("neutral");
  const [editorMessage, setEditorMessage] = useState("");
  const [replay, setReplay] = useState(false);
  const [screen, setScreen] = useState<"main" | "help" | "review">("main");
  const [editing, setEditing] = useState(editor);
  const [pairIndex, setPairIndex] = useState(0);
  const [step, setStep] = useState<"pair" | "source" | "manage">("pair");
  const [helpTopic, setHelpTopic] = useState("play");
  const [reviewIndex, setReviewIndex] = useState(0);
  const errors = validate(draft);
  const finished = matched.length === pairs.length;
  const selectedPair = pairs.find(pair => pair.id === left);
  const score = normalizedScore(firstCorrect.length, pairs.length);

  function reset(content = pairs, begin = false) {
    setStarted(begin); setLeft(null); setRight(null); setMatched([]); setAttempts({}); setReviewIndex(0);
    setFirstCorrect([]); setRightOrder(orderFor(content)); setShuffle(0); setTone("neutral");
    setMessage("Choose a pair.");
  }
  function connect() {
    if (!left || !right) { setMessage("Select one passage and one meaning before connecting."); setTone("wrong"); return; }
    if (matched.includes(left) || matched.includes(right)) return;
    const pair = pairs.find(item => item.id === left)!;
    const previous = attempts[left] ?? 0;
    setAttempts(current => ({ ...current, [left]: previous + 1 }));
    if (left === right) {
      setMatched(current => [...current, left]);
      if (!previous) setFirstCorrect(current => [...current, left]);
      setMessage(`Connected · ${pair.reference}. ${pair.explanation}`);
      setTone("correct"); setLeft(null); setRight(null);
    } else {
      setMessage(`Not quite. Try another meaning for ${pair.left}. This pair no longer earns points.`);
      setTone("wrong"); setRight(null);
    }
  }
  function update(index: number, field: keyof Pair, value: string) {
    setDraft(current => current.map((pair, position) => position === index ? { ...pair, [field]: value } : pair));
    setEditorMessage("Changes saved here. Choose Play preview to try them.");
  }

  function preview() {
    if (errors.length) { setEditorMessage(errors[0]); return; }
    const content = draft.map(pair => Object.fromEntries(Object.entries(pair).map(([key, value]) => [key, value.trim()])) as Pair);
    setPairs(content); reset(content, true); setEditing(false); setScreen("main");
  }
  const currentDraft = draft[pairIndex];
  const mainTitle = screen === "help" ? "A little help." : screen === "review" ? "Your connections." : editing ? "Make a pair." : "Match.";
  return <section className={styles.simulation} aria-label="Scripture Match demonstration">
    <header className={styles.header}>
      <div><div className={styles.eyebrow}>MATCH · DEMO</div><h2>{mainTitle}</h2></div>
      <div className={styles.headerActions}>{editor && !editing && screen === "main" && <button className={styles.helpButton} onClick={() => { setEditing(true); setEditorMessage(""); }}>Edit</button>}<button className={styles.helpButton} onClick={() => setScreen(screen === "help" ? "main" : "help")}>{screen === "help" ? "Back" : "Help"}</button></div>
    </header>
    {screen === "help" ? <div className={styles.help}>
      <label className={styles.topicPicker}>Help with<select value={helpTopic} onChange={event => setHelpTopic(event.target.value)}><option value="play">Playing</option><option value="points">Points</option><option value="about">About this demo</option>{editor && <option value="edit">Editing pairs</option>}</select></label>
      {helpTopic === "play" && <><h3>Connect a passage to its meaning.</h3><p>Choose a tile from each column, then Connect pair. Choose a selected tile again to clear it. With a keyboard, use Tab, then Enter or Space.</p><button className={styles.secondary} onClick={() => { setLeft(null); setRight(null); setMessage("Selections cleared. No try used."); setTone("neutral"); setScreen("main"); }}>Clear my selections</button></>}
      {helpTopic === "points" && <><h3>Your first try counts.</h3><p>Each pair earns a point if your first try is correct. Keep trying until all pairs connect. Three of four first tries earns 750 out of 1,000. Hints, shuffling and changing selections do not use a try.</p></>}
      {helpTopic === "about" && <><h3>A practice demo.</h3><p>Passages and paraphrased meanings come from the supplied Match example, version 1, not a Bible translation quotation. Scores stay here and never enter a church leaderboard. Memory reflections are separate from Match points.</p></>}
      {helpTopic === "edit" && editor && <><h3>Make 4–8 clear pairs.</h3><p>Use different passages and meanings. Add a source and explanation. Manage lets you rename, add or remove pairs. Play preview tries your draft without publishing or recording a score. AI suggestions and church review are not available here.</p><button className={styles.secondary} onClick={() => { setDraft(FIXTURE.map(pair => ({ ...pair }))); setPairIndex(0); setStep("pair"); setEditing(true); setScreen("main"); setEditorMessage("Original pairs restored."); }}>Restore original pairs</button></>}
    </div> : screen === "review" ? <div className={styles.review}>
      <button className={styles.secondary} onClick={() => setScreen("main")}>Back to {finished ? "results" : "play"}</button>
      {!matched.length && <p>Your completed pairs will appear here.</p>}
      {matched.length > 0 && <label className={styles.topicPicker}>Choose a connection<select value={reviewIndex} onChange={event => setReviewIndex(Number(event.target.value))}>{matched.map((id, index) => <option key={id} value={index}>{index + 1} of {matched.length} · {pairs.find(pair => pair.id === id)!.left}</option>)}</select></label>}
      {matched.slice(reviewIndex, reviewIndex + 1).map(id => { const pair = pairs.find(item => item.id === id)!; return <article className={styles.connection} key={id}><strong>{pair.left} ↔ {pair.right}</strong><p>{pair.reference} · {pair.explanation}</p><small>{firstCorrect.includes(id) ? "Correct first try" : "Completed with practice"}</small></article>; })}
    </div> : <>
      {editor && editing && <nav className={styles.mode} aria-label="Edit or play"><button className={editing ? styles.active : ""} aria-pressed={editing} onClick={() => { setEditing(true); setEditorMessage(""); }}>Edit pairs</button><button className={!editing ? styles.active : ""} aria-pressed={!editing} onClick={preview}>Play preview</button></nav>}
      {editor && editing ? <div className={styles.editor}>
        <label className={styles.pairPicker}>Choose pair<select value={pairIndex} onChange={event => { setPairIndex(Number(event.target.value)); setEditorMessage(""); }}>{draft.map((pair, index) => <option key={index} value={index}>Pair {index + 1} of {draft.length} · {pair.left || "New pair"}</option>)}</select></label>
        <div className={styles.steps} aria-label="Pair fields">{([ ["pair", "Pair"], ["source", "Source"], ["manage", "Manage"] ] as const).map(([value, label]) => <button key={value} className={step === value ? styles.active : ""} aria-pressed={step === value} onClick={() => setStep(value)}>{label}</button>)}</div>
        <div className={styles.fields}>
          {((step === "source" ? [["reference", "Where is it from?"], ["explanation", "Explain the connection"]] : step === "manage" ? [["id", "Pair name (unique)"]] : [["left", "Passage"], ["right", "Matching meaning"]]) as [keyof Pair, string][]).map(([field, label]) => <label key={field}>{label}{field === "explanation" ? <textarea maxLength={280} value={currentDraft[field]} onChange={event => update(pairIndex, field, event.target.value)} /> : <input maxLength={280} value={currentDraft[field]} onChange={event => update(pairIndex, field, event.target.value)} />}</label>)}
        </div>
        {step === "manage" && <div className={styles.editorActions}><button className={styles.secondary} disabled={draft.length >= 8} onClick={() => { setDraft(current => [...current, { id: `pair-${Date.now()}`, left: "", right: "", reference: "", explanation: "" }]); setPairIndex(draft.length); setStep("pair"); setEditorMessage("Add a passage and its matching meaning."); }}>Add pair</button><button className={styles.secondary} disabled={draft.length <= 4} onClick={() => { setDraft(current => current.filter((_, index) => index !== pairIndex)); setPairIndex(Math.max(0, pairIndex - 1)); setEditorMessage("Pair removed."); }}>Remove pair</button></div>}
        <p className={styles.editorStatus} role="status" aria-live="polite">{editorMessage || (errors.length ? errors[0] : "Ready to try. Choose Play preview.")}</p>
      </div> : <>
        <div className={styles.meta}><span>{editor ? "Preview · no score" : replay ? "Practice" : "Match the meanings"}</span><button onClick={() => setScreen("review")}>{matched.length} / {pairs.length} connected</button></div>
        {!started ? <div className={styles.intro}><div className={styles.introMark} aria-hidden="true">↔</div><h3>Bring the words together.</h3><p>Choose a pair.<br />Then connect your pair.</p><button className={styles.primary} onClick={() => setStarted(true)}>Start matching</button></div> : <>
          {!finished ? <>
            <div className={styles.boardHeader}><span>Passages</span><span>Meanings</span></div>
            <div className={styles.board}>
              <div className={styles.column}>{pairs.filter(pair => !matched.includes(pair.id)).map(pair => <button key={pair.id} className={`${styles.tile} ${left === pair.id ? styles.selected : ""}`} aria-pressed={left === pair.id} onClick={() => setLeft(current => current === pair.id ? null : pair.id)}>{pair.left}<span aria-hidden="true">{left === pair.id ? "●" : "○"}</span></button>)}</div>
              <div className={styles.bridge} aria-hidden="true">{left && right ? "↔" : "·"}</div>
              <div className={styles.column}>{rightOrder.filter(id => !matched.includes(id)).map(id => { const pair = pairs.find(item => item.id === id)!; return <button key={id} className={`${styles.tile} ${right === id ? styles.selected : ""}`} aria-pressed={right === id} onClick={() => setRight(current => current === id ? null : id)}>{pair.right}<span aria-hidden="true">{right === id ? "●" : "○"}</span></button>; })}</div>
            </div>
            <div className={styles.actions}><button className={styles.primary} onClick={connect}>Connect pair ↔</button><div className={styles.tools}><button className={styles.secondary} onClick={() => { setTone("neutral"); setMessage(selectedPair ? `${selectedPair.reference} · ${selectedPair.explanation}` : "Choose a passage first for a hint."); }}>Hint</button><button className={styles.secondary} onClick={() => { const next = shuffle + 1; setShuffle(next); setRightOrder(orderFor(pairs, next)); setMessage("Meanings shuffled. No try used."); setTone("neutral"); }}>Shuffle meanings</button></div></div>
          </> : <div className={styles.results}><div className={styles.eyebrow}>ALL PAIRS CONNECTED</div><h3>A little more rooted.</h3>{editor ? <p>Preview complete · no score</p> : <><p className={styles.resultScore}>{score}<span> / 1,000</span></p><p>{firstCorrect.length} of {pairs.length} right on your first try.</p></>}<button className={styles.primary} onClick={() => { setReplay(true); reset(pairs, true); }}>Play again</button></div>}
          <p role="status" aria-live="polite" aria-atomic="true" className={`${styles.feedback} ${tone === "wrong" ? styles.wrong : tone === "correct" ? styles.correct : ""}`}>{message}</p>
        </>}
      </>}
    </>}
  </section>;
}
