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

  const [view,setView]=useState<'board'|'words'|'coordinates'|'help'|'settings'|'editword'|'source'>(editor?'settings':'board');

  const [wordIndex,setWordIndex]=useState(0);
  const [helpTopic,setHelpTopic]=useState<'play'|'controls'|'score'|'demo'>('play');

  const [selectedWord,setSelectedWord]=useState(0);

  const [readRow,setReadRow]=useState(1);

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

    if(word===undefined){setMessage('No match. Choose a straight word’s first and last letters.');return;}

    if(found.includes(word)){setMessage(`${words[word].text} was already found. It counts once.`);return;}

    const next=[...found,word];setFound(next);

    setMessage(`${words[word].text} found.${hinted.includes(word)?' Hinted: no points.':''} See Words for its meaning.`);

    if(next.length===words.length)setPhase('done');

  };

  const hint=(word:number)=>{if(phase!=='play'||found.includes(word))return;setHinted(prev=>prev.includes(word)?prev:[...prev,word]);const cells=puzzle.placements[word].cells;setMessage(`${words[word].text}: (${Math.floor(cells[0]/size)+1}, ${cells[0]%size+1}) to (${Math.floor(cells.at(-1)!/size)+1}, ${cells.at(-1)!%size+1}). No points for this word.`);};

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

  const editing=['settings','editword','source'].includes(view);

  const updateWord=(field:keyof Word,value:string)=>setDraft({...draft,words:draft.words.map((w,i)=>i===wordIndex?{...w,[field]:value}:w)});

  const wordPicker=(isDraft=false)=><label>Word<select value={isDraft?wordIndex:selectedWord} onChange={e=>isDraft?setWordIndex(Number(e.target.value)):setSelectedWord(Number(e.target.value))}>{(isDraft?draft.words:words).map((w,i)=><option key={i} value={i}>{w.text||`Word ${i+1}`}{!isDraft&&found.includes(i)?' · Found':!isDraft&&hinted.includes(i)?' · Hinted':''}</option>)}</select></label>;

  return <section className={styles.shell} aria-label="Word search demo">

    <header className={styles.header}><div><span className={styles.eyebrow}>DEMO</span><h2>Word search</h2></div><button onClick={()=>setView(view==='help'?'board':'help')}>{view==='help'?'Back to puzzle':'Help'}</button></header>

    {editing?<nav className={styles.nav} aria-label="Puzzle editor steps">{(['settings','editword','source'] as const).map((step,i)=><button key={step} aria-current={view===step?'step':undefined} onClick={()=>setView(step)}>{i+1}. {step==='settings'?'Puzzle':step==='editword'?'Word':'Source'}</button>)}</nav>:<nav className={styles.nav} aria-label="Puzzle views"><button aria-current={view==='board'?'page':undefined} onClick={()=>setView('board')}>Grid</button><button aria-current={view==='words'?'page':undefined} onClick={()=>setView('words')}>Words</button><button aria-current={view==='coordinates'?'page':undefined} onClick={()=>setView('coordinates')}>Numbers</button></nav>}

    {view==='settings'&&<div className={styles.panel}><h3>Puzzle settings</h3><div className={styles.settings}><label>Grid size<input type="number" min={8} max={14} value={draft.size} onChange={e=>setDraft({...draft,size:Number(e.target.value)})}/></label><label>Seed<input maxLength={80} value={draft.seed} onChange={e=>setDraft({...draft,seed:e.target.value})}/></label></div><fieldset><legend>Directions</legend><div className={styles.checks}>{(['horizontal','vertical','diagonal','reverse'] as const).map(k=><label className={styles.check} key={k}><input type="checkbox" checked={draft[k]} onChange={e=>setDraft({...draft,[k]:e.target.checked})}/>{k==='reverse'?'Backward':k}</label>)}</div></fieldset><p>Use 6–10 words. Grid sizes: 8–14.</p><button onClick={()=>setView('editword')}>Next: words</button></div>}

    {view==='editword'&&<div className={styles.panel}><h3>Edit one word</h3>{wordPicker(true)}<label>Letters only<input value={draft.words[wordIndex].text} maxLength={30} onChange={e=>updateWord('text',e.target.value)}/></label><div className={styles.actions}><button disabled={draft.words.length>=10} onClick={()=>{setWordIndex(draft.words.length);setDraft({...draft,words:[...draft.words,{text:'',source:'',meaning:''}]});}}>Add word</button><button disabled={draft.words.length<=6} onClick={()=>{setDraft({...draft,words:draft.words.filter((_,i)=>i!==wordIndex)});setWordIndex(Math.max(0,wordIndex-1));}}>Remove</button></div><button onClick={()=>setView('source')}>Next: source</button></div>}

    {view==='source'&&<div className={styles.panel}><h3>Edit source</h3>{wordPicker(true)}<label>Passage reference<input value={draft.words[wordIndex].source} maxLength={240} onChange={e=>updateWord('source',e.target.value)}/></label><label>Meaning<textarea rows={3} value={draft.words[wordIndex].meaning} maxLength={240} onChange={e=>updateWord('meaning',e.target.value)}/></label></div>}

    {editing&&<><button className={styles.primary} onClick={()=>{try{const next=generateWordSearch(draft);reset(next);setSelectedWord(0);setReadRow(1);setError('');setView('board');}catch(e){setError(e instanceof Error?e.message:'Unable to generate puzzle.');}}}>Generate and play</button>{error&&<p role="alert" className={styles.error}>{error}</p>}</>}

    {view==='help'&&<div className={styles.panel}><label>Help topic<select value={helpTopic} onChange={e=>setHelpTopic(e.target.value as typeof helpTopic)}><option value="play">How to play</option><option value="controls">Keyboard and larger controls</option><option value="score">Hints and points</option><option value="demo">About this demo</option></select></label>
      {helpTopic==='play'&&<><h3>How to play</h3><p>Find {words.length} words. Tap the first letter, then the last.</p><p>Use straight {directionNames} lines. {puzzle.config.reverse?'Backward words allowed.':'Forward words only.'} Bent paths do not count. Find each word once.</p><p>Words shows the word list, meanings and passage references.</p></>}
      {helpTopic==='controls'&&<><h3>Choose your controls</h3><p>Tap letters, or use arrow keys to move. Enter or Space selects a letter. Escape clears your selection.</p><p>For larger controls, open Numbers. Read a numbered row, then enter the first and last letter’s row and column.</p></>}
      {helpTopic==='score'&&<><h3>Hints and points</h3><p>A hint reveals a word’s location. That word earns no points, even if you find it later.</p><p>Points are your unhinted finds divided by all words, rounded to 1,000. Four of six earns 667. Finding all words ends play, including hinted words.</p><p>Finish early to keep partial credit. There is no timer.</p></>}
      {helpTopic==='demo'&&<><h3>About this demo</h3><p>Draft design with illustrative passage references and paraphrased meanings. No church sermon assets. No live rank. Browser memory only.</p><p>Word discovery does not measure memory or change a memory self-report.</p><p className={styles.seed}>Seed: {puzzle.config.seed}</p>{editor&&<button onClick={()=>setView('settings')}>Edit puzzle</button>}</>}
    </div>}

    {!editing&&view!=='help'&&<><div className={styles.toolbar}><strong>{found.length}/{words.length} found</strong><span>{score} points</span>{phase==='ready'?<button onClick={()=>{setPhase('play');setMessage('Choose a first letter.');}}>Start</button>:phase==='play'?<button onClick={()=>{setPhase('done');setStart(null);setMessage('Finished. Your score is shown above.');}}>Finish</button>:<button onClick={()=>reset()}>Replay</button>}</div>

    {phase==='done'&&view!=='words'?<div className={styles.results}><h3>{found.length===words.length?'All words found':'Puzzle finished'}</h3><strong>{score} / 1,000</strong><p>{found.filter(w=>!hinted.includes(w)).length} unhinted finds of {words.length}. {hinted.length} hinted.</p><p>Demo score. No live rank.</p><button onClick={()=>{reset();setView('board');}}>Play again</button>{editor&&<button onClick={()=>setView('settings')}>Edit puzzle</button>}</div>:<>

    {view==='board'&&<><p className={styles.prompt}>Tap the first letter, then the last.</p><div className={styles.board} style={{gridTemplateColumns:`repeat(${size}, minmax(0, 1fr))`}} aria-label="Letter board">{puzzle.grid.map((letter,cell)=>{const isFound=puzzle.placements.some(p=>found.includes(p.word)&&p.cells.includes(cell));const isHint=puzzle.placements.some(p=>hinted.includes(p.word)&&!found.includes(p.word)&&p.cells.includes(cell));return <button key={cell} ref={el=>{refs.current[cell]=el;}} disabled={phase!=='play'} aria-label={`Row ${Math.floor(cell/size)+1}, column ${cell%size+1}: ${letter}${isFound?', found':''}${isHint?', hinted':''}`} aria-pressed={start===cell} className={`${styles.cell} ${isFound?styles.found:''} ${isHint?styles.hinted:''} ${start===cell?styles.selected:''}`} onClick={()=>select(cell)} onKeyDown={e=>key(e,cell)}>{letter}</button>;})}</div><div className={styles.wordControl}>{wordPicker()}<button disabled={phase!=='play'||found.includes(selectedWord)} onClick={()=>hint(selectedWord)}>Hint</button></div></>}

    {view==='words'&&<div className={styles.panel}><h3>Words to find</h3>{wordPicker()}<p className={styles.wordStatus}>{found.includes(selectedWord)?'Found':hinted.includes(selectedWord)?'Hinted · no points':'Still to find'}</p><h3>{words[selectedWord].text}</h3><p>{words[selectedWord].meaning}</p><cite>{words[selectedWord].source}</cite><div className={styles.actions}><button disabled={phase!=='play'||found.includes(selectedWord)} onClick={()=>hint(selectedWord)}>Hint</button><button onClick={()=>setView('board')}>Back to grid</button></div></div>}

    {view==='coordinates'&&<div className={styles.panel}><h3>Choose by number</h3><p>Enter the first and last letter’s row and column. Read a row below; columns are numbered from 1.</p><label>Read a row<select value={readRow} onChange={e=>setReadRow(Number(e.target.value))}>{Array.from({length:size},(_,i)=><option key={i} value={i+1}>Row {i+1}</option>)}</select></label><p className={styles.rowLetters} aria-label={`Row ${readRow}, columns 1 to ${size}`}>{puzzle.grid.slice((readRow-1)*size,readRow*size).map((letter,i)=><span key={i}><small>{i+1}</small>{letter}</span>)}</p><div className={styles.coordinates}>{['Start row','Start column','End row','End column'].map((label,i)=><label key={label}>{label}<input type="number" min={1} max={size} value={coords[i]} onChange={e=>setCoords(coords.map((v,j)=>i===j?Number(e.target.value):v))}/></label>)}</div><button disabled={phase!=='play'} onClick={()=>{if(coords.some(v=>!Number.isInteger(v)||v<1||v>size)){setMessage(`Use whole numbers from 1 to ${size}.`);return;}discover((coords[0]-1)*size+coords[1]-1,(coords[2]-1)*size+coords[3]-1);setStart(null);}}>Check word</button></div>}

    </>}<p role="status" aria-live="polite" className={styles.feedback}>{message}</p></>}

  </section>;

}

