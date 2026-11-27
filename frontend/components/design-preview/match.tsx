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
    if (new Set(pairs.map(pair => clean(pair[field]))).size !== pairs.length) errors.push(`Each ${field === "id" ? "pair ID" : `${field} item`} must be unique; duplicate text creates ambiguous matches.`);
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
  const [message, setMessage] = useState("Choose a passage, then its meaning. Connect the pair when you are ready.");
  const [tone, setTone] = useState<"neutral" | "correct" | "wrong">("neutral");
  const [editorMessage, setEditorMessage] = useState("");
  const [replay, setReplay] = useState(false);
  const errors = validate(draft);
  const finished = matched.length === pairs.length;
  const selectedPair = pairs.find(pair => pair.id === left);
  const score = normalizedScore(firstCorrect.length, pairs.length);

  function reset(content = pairs, begin = false) {
    setStarted(begin); setLeft(null); setRight(null); setMatched([]); setAttempts({});
    setFirstCorrect([]); setRightOrder(orderFor(content)); setShuffle(0); setTone("neutral");
    setMessage("Choose a passage, then its meaning. Connect the pair when you are ready.");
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
      setMessage(`Connected. ${pair.reference}: ${pair.explanation}${previous ? " Completed with practice; first-attempt credit remains 0." : " First attempt correct."}`);
      setTone("correct"); setLeft(null); setRight(null);
    } else {
      setMessage(`Those do not connect. ${pair.left} remains on the board. Try another meaning; its first-attempt credit is now 0.`);
      setTone("wrong"); setRight(null);
    }
  }
  function update(index: number, field: keyof Pair, value: string) {
    setDraft(current => current.map((pair, position) => position === index ? { ...pair, [field]: value } : pair));
    setEditorMessage("Draft changed. Apply it to restart the playable preview.");
  }

  return <section className={styles.simulation} aria-label="Scripture Match demonstration">
    <header className={styles.header}>
      <div><div className={styles.eyebrow}>DEMO · SCRIPTURE MATCH · FIXTURE V1</div><h2>Make the connection.</h2><p>A passage. A meaning. A moment of recognition.</p></div>
      <div className={styles.seal} aria-hidden="true"></div>
    </header>
    <div className={styles.meta}><span>{editor ? "UNSCORED EDITOR PREVIEW" : replay ? "PRACTICE REPLAY" : "DEMO ROUND"}</span><span>{matched.length} / {pairs.length} connected</span></div>
    {!started ? <div className={styles.intro}>
      <span className={styles.smallLabel}>HOW TO PLAY</span><h3>Bring the words together.</h3>
      <p>Select a passage on the left and a meaning on the right, then choose <strong>Connect pair</strong>. Tap again to deselect. Every correct connection settles into your collection.</p>
      <p>Only a correct first committed match earns credit. Changing a selection is free; a wrong connection cannot regain credit. Hints and shuffling do not submit an answer.</p>
      <button className={styles.primary} onClick={() => setStarted(true)}>Start {pairs.length}-pair {editor ? "preview" : "round"} <span aria-hidden="true"></span></button>
      <p className={styles.keyboard}>Keyboard: Tab to a tile, Enter or Space to select, then activate Connect pair.</p>
    </div> : <>
      {!finished ? <>
        <div className={styles.boardHeader}><span>01 · PASSAGES</span><button className={styles.shuffle} onClick={() => { const next = shuffle + 1; setShuffle(next); setRightOrder(orderFor(pairs, next)); setMessage("Meanings shuffled. Your selections and first-attempt credit are unchanged."); setTone("neutral"); }}>Shuffle meanings </button><span>02 · MEANINGS</span></div>
        <div className={styles.board}>
          <div className={styles.column}>{pairs.filter(pair => !matched.includes(pair.id)).map(pair => <button key={pair.id} className={`${styles.tile} ${left === pair.id ? styles.selected : ""}`} aria-pressed={left === pair.id} onClick={() => setLeft(current => current === pair.id ? null : pair.id)}><span className={styles.tileIcon} aria-hidden="true">{left === pair.id ? "●" : "○"}</span><span>{pair.left}{!!attempts[pair.id] && <small>Practice connection</small>}</span></button>)}</div>
          <div className={styles.bridge} aria-hidden="true"><span className={left && right ? styles.ready : ""}>{left && right ? "⟷" : "···"}</span></div>
          <div className={styles.column}>{rightOrder.filter(id => !matched.includes(id)).map(id => { const pair = pairs.find(item => item.id === id)!; return <button key={id} className={`${styles.tile} ${right === id ? styles.selected : ""}`} aria-pressed={right === id} onClick={() => setRight(current => current === id ? null : id)}><span>{pair.right}</span><span className={styles.tileIcon} aria-hidden="true">{right === id ? "●" : "○"}</span></button>; })}</div>
        </div>
        <div className={styles.actions}><button className={styles.primary} onClick={connect}>Connect pair <span aria-hidden="true"></span></button><button className={styles.secondary} onClick={() => { setTone("neutral"); setMessage(selectedPair ? `Hint for ${selectedPair.left}: ${selectedPair.explanation} No answer submitted.` : "Choose a passage first to receive its explanation as a hint."); }}>Need a hint?</button><button className={styles.secondary} onClick={() => { setLeft(null); setRight(null); setMessage("Selections cleared. No attempt used."); setTone("neutral"); }}>Clear selection</button></div>
      </> : <div className={styles.results}><div className={styles.eyebrow}>EVERY CONNECTION FOUND</div><h3>A little more rooted.</h3>{editor ? <p className={styles.resultScore}>Preview complete · no score</p> : <><p className={styles.resultScore}>{score}<span> / 1,000</span></p><p>{firstCorrect.length} of {pairs.length} correct on the first committed attempt.</p></>}<button className={styles.primary} onClick={() => { setReplay(true); reset(pairs, true); }}>Play again for practice </button></div>}
      <p role="status" aria-live="polite" aria-atomic="true" className={`${styles.feedback} ${tone === "wrong" ? styles.wrong : tone === "correct" ? styles.correct : ""}`}>{message}</p>
      <div className={styles.tray}><div className={styles.trayTitle}><h3>Your connections</h3><span>{matched.length.toString().padStart(2, "0")}</span></div>{matched.length === 0 ? <p className={styles.empty}>The connections you discover will gather here.</p> : matched.map(id => { const pair = pairs.find(item => item.id === id)!; return <div key={id} className={styles.connection}><div><strong>{pair.left}</strong><span aria-hidden="true"> ⟷ </span><strong>{pair.right}</strong></div><p>{pair.reference} · {pair.explanation}</p><small>{firstCorrect.includes(id) ? "✓ First attempt" : "✓ Completed with practice"}</small></div>; })}</div>
    </>}
    <footer className={styles.provenance}><strong>Demo content · browser only.</strong> Scripture references and paraphrased themes are supplied by the MATCH prototype fixture v1; no translation quotation or church artwork. {editor ? "Edited drafts are local, unapproved demonstration content." : "This demonstration score never enters a church rank or leaderboard."} Memory self-reports are separate and are not part of Match scoring. Proposed colors await owner approval.</footer>
    {editor && <div className={styles.editor}><div className={styles.eyebrow}>MANUAL CONTENT STUDIO</div><h3>Build a meaningful pair.</h3><p>Each row defines one exclusive connection. Use 4–8 unique passages and meanings. Reference and explanation appear after a correct connection and in hints.</p><div className={styles.editorRows}>{draft.map((pair, index) => <fieldset key={index}><legend>Pair {index + 1}</legend><div className={styles.fieldGrid}>{([ ["id", "Stable pair ID"], ["left", "Passage / left item"], ["right", "Meaning / right item"], ["reference", "Source reference"], ["explanation", "Explanation / hint"] ] as [keyof Pair, string][]).map(([field, label]) => <label key={field}>{label}{field === "explanation" ? <textarea maxLength={280} value={pair[field]} onChange={event => update(index, field, event.target.value)} /> : <input maxLength={280} value={pair[field]} onChange={event => update(index, field, event.target.value)} />}</label>)}</div><button className={styles.secondary} disabled={draft.length <= 4} onClick={() => { setDraft(current => current.filter((_, position) => position !== index)); setEditorMessage("Pair removed from draft. Apply to preview."); }}>Remove pair {index + 1}</button></fieldset>)}</div>
      <div className={styles.actions}><button className={styles.secondary} disabled={draft.length >= 8} onClick={() => { setDraft(current => [...current, { id: "", left: "", right: "", reference: "", explanation: "" }]); setEditorMessage("New pair added. Complete all five fields."); }}>Add pair ({draft.length}/8)</button><button className={styles.primary} disabled={errors.length > 0} onClick={() => { const content = draft.map(pair => Object.fromEntries(Object.entries(pair).map(([key, value]) => [key, value.trim()])) as Pair); setPairs(content); reset(content, true); setEditorMessage("Draft applied. The playable preview above has restarted with your content. No score or publication is created."); }}>Apply & play preview </button><button className={styles.secondary} onClick={() => { setDraft(FIXTURE.map(pair => ({ ...pair }))); setEditorMessage("Original fixture restored to draft. Apply to preview."); }}>Restore fixture draft</button></div>
      {errors.length > 0 && <div className={styles.validation}><strong>Resolve before preview:</strong><ul>{errors.map(error => <li key={error}>{error}</li>)}</ul></div>}<p role="status" aria-live="polite">{editorMessage}</p><p className={styles.keyboard}>AI drafting and church approval are future workflows. This studio supports manual browser-local drafts only. Unique text is checked; a church reviewer must confirm semantic clarity before any future use.</p>
    </div>}
  </section>;
}

