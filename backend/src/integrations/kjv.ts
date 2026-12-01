import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

import { kjvBooks } from '../../contracts/published-study-references.js';

const sourceUrl=new URL('../../scripture/kjv-1769-vpl.txt',import.meta.url);
let verses:Map<string,string>|undefined;
function corpus(){
  if(verses)return verses;
  const raw=readFileSync(sourceUrl,'utf8');
  const digest=createHash('sha256').update(raw).digest('hex');
  if(digest!=='7f46250da578d6256d195475c4c94b3909665fc7712efaf1989a58c38bf3c69e')throw new Error('KJV corpus digest mismatch');
  const result=new Map<string,string>();
  for(const line of raw.split(/\r?\n/)){
    const match=/^([1-4]?[A-Z]{2,3}) (\d+):(\d+) (.+)$/.exec(line);
    if(match)result.set(`${match[1]}:${match[2]}:${match[3]}`,match[4]!.replace(/^¶\s*/,''));
  }
  verses=result;return result;
}
export interface KjvReading {reference:string;translation:'KJV';edition:'1769';source:'eBible/CrossWire eng-kjv';verses:{number:number;text:string}[];digest:string}
export function resolveKjv(reference:string):KjvReading|null {
  const match=/^(.+?)\s+(\d{1,3}):(\d{1,3})(?:[-–](\d{1,3}))?$/.exec(reference.trim());
  if(!match)return null;
  const book=kjvBooks[match[1]!.toLowerCase().replace(/\s+/g,' ')];
  const chapter=Number(match[2]),first=Number(match[3]),last=Number(match[4]??match[3]);
  if(!book||chapter<1||first<1||last<first||last-first>29)return null;
  const text=corpus(),selected:{number:number;text:string}[]=[];
  for(let number=first;number<=last;number++){
    const verse=text.get(`${book}:${chapter}:${number}`);
    if(!verse)return null;
    selected.push({number,text:verse});
  }
  const canonical=`${match[1]!.replace(/\s+/g,' ')} ${chapter}:${first}${last===first?'':`-${last}`}`;
  return {reference:canonical,translation:'KJV',edition:'1769',source:'eBible/CrossWire eng-kjv',verses:selected,digest:createHash('sha256').update(JSON.stringify(selected)).digest('hex')};
}

/** Resolve published reader chapters without changing Co-Writer's verse-range limits. */
export function resolvePublishedKjv(reference: string): KjvReading["verses"] | null {
  const chapter = /^(.+?) (\d{1,3})$/.exec(reference);
  if (!chapter) return resolveKjv(reference)?.verses ?? null;
  const book = kjvBooks[chapter[1]!.toLowerCase()];
  if (!book) return null;
  const data = corpus();
  const selected: KjvReading["verses"] = [];
  for (let number = 1; ; number++) {
    const text = data.get(`${book}:${Number(chapter[2])}:${number}`);
    if (!text) break;
    selected.push({ number, text });
  }
  return selected.length ? selected : null;
}
