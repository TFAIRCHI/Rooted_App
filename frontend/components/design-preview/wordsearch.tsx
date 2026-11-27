'use client';

import { useRef, useState, type KeyboardEvent } from 'react';
import { normalizedScore, type SimulationProps } from './game-contract';
import styles from './wordsearch.module.css';

type Word = { text: string; source: string; meaning: string };
type Config = { size: number; seed: string; horizontal: boolean; vertical: boolean; diagonal: boolean; reverse: boolean; words: Word[] };
type Placement = { word: number; cells: number[] };
type Puzzle = { config: Config; grid: string[]; placements: Placement[] };
const DEFAULT: Config = { size: 10, seed: 'rooted-demo-01', horizontal: true, vertical: true, diagonal: true, reverse: true, words: [
  { text: 'FAITH', source: 'Hebrews 11:1', meaning: 'Confidence in what we hope for.' },
  { text: 'GRACE', source: 'Ephesians 2:8–9', meaning: 'Salvation is God’s gift.' },
  { text: 'WORD', source: 'Psalm 119:105', meaning: 'God’s word guides our steps.' },
  { text: 'LIGHT', source: 'John 8:12', meaning: 'Jesus describes himself as the light of the world.' },
  { text: 'LOVE', source: '1 Corinthians 13:4', meaning: 'Love is patient and kind.' },
  { text: 'TRUTH', source: 'John 14:6', meaning: 'Jesus describes himself as the way, truth and life.' },
] };

export function generateWordSearch(input: Config): Puzzle {
  const config = { ...input, words: input.words.map(w => ({ ...w, text: w.text.trim().toUpperCase() })) };
  const { size, words } = config;
  if (!Number.isInteger(size) || size < 8 || size > 14) throw new Error('Choose a whole grid size from 8 to 14.');
  if (words.length < 6 || words.length > 10) throw new Error('Use 6–10 words.');
  if (!config.seed.trim() || config.seed.length > 80) throw new Error('Enter a seed of 1–80 characters.');
  if (words.some(w => !/^[A-Z]{2,14}$/.test(w.text) || w.text.length > size || !w.source.trim() || !w.meaning.trim())) throw new Error('Each word needs 2–14 letters A–Z, must fit the grid, and needs a source and meaning.');
  if (new Set(words.map(w => w.text)).size !== words.length) throw new Error('Words must be unique after removing outer spaces and normalizing case.');
  const dirs: number[][] = [];
  if (config.horizontal) dirs.push([0, 1]);
  if (config.vertical) dirs.push([1, 0]);
  if (config.diagonal) dirs.push([1, 1], [1, -1]);
  if (!dirs.length) throw new Error('Enable at least one direction.');
  if (config.reverse) dirs.push(...dirs.map(([r,c]) => [-r,-c]));
  let state = 2166136261;
  for (const ch of config.seed) state = Math.imul(state ^ ch.charCodeAt(0), 16777619) >>> 0;
  const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
  const allDirs = [[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]];
  for (let attempt = 0; attempt < 128; attempt++) {
    const grid = Array<string>(size * size).fill('');
    const placements: Placement[] = [];
    for (let word = 0; word < words.length; word++) {
      const letters = words[word].text;
      const candidates: number[][] = [];
      for (let r=0;r<size;r++) for (let c=0;c<size;c++) for (const [dr,dc] of dirs) {
        const cells = Array.from(letters, (_,i) => { const row=r+dr*i, col=c+dc*i; return row<0 || row>=size || col<0 || col>=size ? -1 : row*size+col; });
        if (cells.every((cell,i) => cell>=0 && (!grid[cell] || grid[cell]===letters[i]))) candidates.push(cells);
      }
      if (!candidates.length) break;
      const cells = candidates[Math.floor(random()*candidates.length)];
      cells.forEach((cell,i) => { grid[cell]=letters[i]; });
      placements.push({ word, cells });
    }
    if (placements.length!==words.length) continue;
    for (let i=0;i<grid.length;i++) if (!grid[i]) grid[i]='ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(random()*26)];
    // Scan every direction, including disabled ones, to reject accidental target occurrences.
    const valid = words.every((word, wi) => {
      const occurrences = new Set<string>();
      for (let r=0;r<size;r++) for (let c=0;c<size;c++) for (const [dr,dc] of allDirs) {
        const cells = Array.from(word.text, (_,i) => { const row=r+dr*i,col=c+dc*i; return row<0 || row>=size || col<0 || col>=size ? -1 : row*size+col; });
        if (cells.every((cell,i) => cell>=0 && grid[cell]===word.text[i])) occurrences.add([...cells].sort((a,b)=>a-b).join(','));
      }
      const stored = placements[wi].cells;
      return stored.every((cell,i)=>grid[cell]===word.text[i]) && occurrences.size===1 && occurrences.has([...stored].sort((a,b)=>a-b).join(','));
    });
    if (valid) return { config, grid, placements };
  }
  throw new Error('Generation failed after 128 attempts: no grid with unique target occurrences. Change the seed, directions or words.');
}

export function matchWordSearch(puzzle: Puzzle, start: number, end: number): number | undefined {
  return puzzle.placements.find(p => (p.cells[0]===start && p.cells.at(-1)===end) || (puzzle.config.reverse && p.cells[0]===end && p.cells.at(-1)===start))?.word;
}

export function WordSearchSimulation({ editor = false }: SimulationProps) {
  const [draft,setDraft]=useState<Config>(DEFAULT);
  const [puzzle,setPuzzle]=useState<Puzzle>(()=>generateWordSearch(DEFAULT));
  const [phase,setPhase]=useState<'ready'|'play'|'done'>('ready');
  const [found,setFound]=useState<number[]>([]);
  const [hinted,setHinted]=useState<number[]>([]);
  const [start,setStart]=useState<number|null>(null);
  const [message,setMessage]=useState('Choose Start puzzle when you are ready.');
  const [error,setError]=useState('');
  const [coords,setCoords]=useState([1,1,1,1]);
  const refs=useRef<(HTMLButtonElement|null)[]>([]);
  const {size,words}=puzzle.config;
  const score=normalizedScore(found.filter(w=>!hinted.includes(w)).length,words.length);
  const reset=(next=puzzle)=>{ setPuzzle(next);setPhase('ready');setFound([]);setHinted([]);setStart(null);setMessage('Puzzle ready. Choose Start puzzle.'); };
  const select=(cell:number)=>{
    if (phase!=='play') return;
    if(start===null){setStart(cell);setMessage(`Start: row ${Math.floor(cell/size)+1}, column ${cell%size+1}. Choose the last letter.`);return;}
    discover(start,cell);setStart(null);
  };
  const discover=(a:number,b:number)=>{
    const word=matchWordSearch(puzzle,a,b);
    if(word===undefined){setMessage('No match. Select the first and last letters of one straight target word. Bent paths are never accepted.');return;}
    if(found.includes(word)){setMessage(`${words[word].text} was already found. It counts once.`);return;}
    const next=[...found,word];setFound(next);
    setMessage(`${words[word].text} found. ${words[word].meaning} Source: ${words[word].source}.${hinted.includes(word)?' Hinted: no score.':''}`);
    if(next.length===words.length)setPhase('done');
  };
  const hint=(word:number)=>{if(phase!=='play'||found.includes(word))return;setHinted(prev=>prev.includes(word)?prev:[...prev,word]);const cells=puzzle.placements[word].cells;setMessage(`${words[word].text}: row ${Math.floor(cells[0]/size)+1}, column ${cells[0]%size+1} to row ${Math.floor(cells.at(-1)!/size)+1}, column ${cells.at(-1)!%size+1}. This word earns no points.`);};
  const key=(event:KeyboardEvent<HTMLButtonElement>,cell:number)=>{
    const row=Math.floor(cell/size),col=cell%size;let next:number;
    if(event.key==='ArrowRight')next=row*size+Math.min(size-1,col+1);
    else if(event.key==='ArrowLeft')next=row*size+Math.max(0,col-1);
    else if(event.key==='ArrowDown')next=Math.min(size-1,row+1)*size+col;
    else if(event.key==='ArrowUp')next=Math.max(0,row-1)*size+col;
    else if(event.key==='Escape'){setStart(null);setMessage('Selection cleared.');return;}else return;
    event.preventDefault();refs.current[next]?.focus();
  };
  const directionNames=[puzzle.config.horizontal?'horizontal':'',puzzle.config.vertical?'vertical':'',puzzle.config.diagonal?'diagonal':''].filter(Boolean).join(', ');
  return <section className={styles.shell} aria-label="Word search demo">
    <header className={styles.header}><span className={styles.eyebrow}>DEMO · THE WORD WORKSHOP</span><h2>Seek the words.<br/>Keep the meaning.</h2><p>A quiet moment with six sermon vocabulary words.</p></header>
    <div className={styles.notice}>Draft visual design · illustrative passage references and paraphrased meanings, not church supplied sermon content. Browser memory only.</div>
    {editor&&<details className={styles.editor} open><summary>Manual puzzle editor</summary><p>Changes apply only after a valid grid is generated. The playable preview below then restarts.</p><div className={styles.settings}><label>Grid size<input type="number" min={8} max={14} value={draft.size} onChange={e=>setDraft({...draft,size:Number(e.target.value)})}/></label><label>Deterministic seed<input maxLength={80} value={draft.seed} onChange={e=>setDraft({...draft,seed:e.target.value})}/></label></div><fieldset><legend>Permitted directions</legend>{(['horizontal','vertical','diagonal','reverse'] as const).map(k=><label className={styles.check} key={k}><input type="checkbox" checked={draft[k]} onChange={e=>setDraft({...draft,[k]:e.target.checked})}/>{k}</label>)}</fieldset>{draft.words.map((word,i)=><fieldset key={i}><legend>Word {i+1}</legend>{(['text','source','meaning'] as const).map(field=><label key={field}>{field==='text'?'Word':field==='source'?'Passage reference':'Source meaning'}<input value={word[field]} maxLength={field==='text'?30:240} onChange={e=>setDraft({...draft,words:draft.words.map((w,j)=>j===i?{...w,[field]:e.target.value}:w)})}/></label>)}<button type="button" disabled={draft.words.length<=6} onClick={()=>setDraft({...draft,words:draft.words.filter((_,j)=>j!==i)})}>Remove word {i+1}</button></fieldset>)}<div className={styles.actions}><button disabled={draft.words.length>=10} onClick={()=>setDraft({...draft,words:[...draft.words,{text:'',source:'',meaning:''}]})}>Add word</button><button onClick={()=>{try{const next=generateWordSearch(draft);reset(next);setError('');}catch(e){setError(e instanceof Error?e.message:'Unable to generate puzzle.');}}}>Generate playable preview</button></div>{error&&<p role="alert" className={styles.error}>{error}</p>}</details>}
    <div className={styles.rules}><strong>How to play</strong><p>Find {words.length} words in a {size} × {size} grid. Tap the first letter, then the last letter. Straight {directionNames} lines; {puzzle.config.reverse?'backward words allowed':'forward words only'}. Use arrow keys to move, Enter or Space to select, Escape to clear.</p><p>Each unique unhinted word earns an equal share of 1,000 points. A hint reveals its location and removes its points. No timer. Finish early to keep partial credit.</p></div>
    <div className={styles.toolbar}><strong>{found.length}/{words.length} found</strong><span>{score} / 1,000</span>{phase==='ready'?<button onClick={()=>{setPhase('play');setMessage('Puzzle started. Choose a first letter.');}}>Start puzzle</button>:phase==='play'?<button onClick={()=>{setPhase('done');setStart(null);setMessage('Finished early. Your earned points are saved in this demo result.');}}>Finish early</button>:<button onClick={()=>reset()}>Replay same puzzle</button>}</div>
    <div className={styles.workspace}><div className={styles.boardArea}><div className={styles.board} style={{gridTemplateColumns:`repeat(${size}, minmax(0, 1fr))`}} aria-label="Letter board">{puzzle.grid.map((letter,cell)=>{const isFound=puzzle.placements.some(p=>found.includes(p.word)&&p.cells.includes(cell));const isHint=puzzle.placements.some(p=>hinted.includes(p.word)&&!found.includes(p.word)&&p.cells.includes(cell));return <button key={cell} ref={el=>{refs.current[cell]=el;}} disabled={phase!=='play'} aria-label={`Row ${Math.floor(cell/size)+1}, column ${cell%size+1}: ${letter}${isFound?', found':''}${isHint?', hinted':''}`} aria-pressed={start===cell} className={`${styles.cell} ${isFound?styles.found:''} ${isHint?styles.hinted:''} ${start===cell?styles.selected:''}`} onClick={()=>select(cell)} onKeyDown={e=>key(e,cell)}>{letter}</button>;})}</div><p className={styles.seed}>Seed: {puzzle.config.seed} · reproducible demo grid</p><details className={styles.alternative}><summary>Large-control coordinate selection</summary><p>Read cell labels, then enter first and last row and column. Coordinates begin at 1.</p><div className={styles.coordinates}>{['Start row','Start column','End row','End column'].map((label,i)=><label key={label}>{label}<input type="number" min={1} max={size} value={coords[i]} onChange={e=>setCoords(coords.map((v,j)=>i===j?Number(e.target.value):v))}/></label>)}</div><button disabled={phase!=='play'} onClick={()=>{if(coords.some(v=>!Number.isInteger(v)||v<1||v>size)){setMessage(`Coordinates must be whole numbers from 1 to ${size}.`);return;}discover((coords[0]-1)*size+coords[1]-1,(coords[2]-1)*size+coords[3]-1);setStart(null);}}>Check coordinates</button></details></div><aside className={styles.bank}><h3>Your word collection</h3><p>Find a word to explore its meaning.</p><ul>{words.map((word,i)=><li key={i}><div><strong>{word.text}</strong><span>{found.includes(i)?'Found':hinted.includes(i)?'Hinted · unscored':'To discover'}</span></div><button disabled={phase!=='play'||found.includes(i)} onClick={()=>hint(i)} aria-label={`Hint for ${word.text}`}>Hint</button>{found.includes(i)&&<p>{word.meaning}<br/><cite>{word.source}</cite></p>}</li>)}</ul></aside></div>
    <p role="status" aria-live="polite" className={styles.feedback}>{message}</p>
    {phase==='done'&&<div className={styles.results}><h3>{found.length===words.length?'Collection complete':'A good place to pause'}</h3><strong>{score} / 1,000</strong><p>{found.filter(w=>!hinted.includes(w)).length} unhinted finds out of {words.length} words. {hinted.length} hinted. Demo score only; no live rank or leaderboard write. Finding four of six without hints earns 667.</p><p>This puzzle measures word discovery. It does not assess memory or any personal memory self-report.</p></div>}
  </section>;
}
