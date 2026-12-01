export const kjvBooks: Readonly<Record<string, string>> = {
  genesis:'GEN',exodus:'EXO',leviticus:'LEV',numbers:'NUM',deuteronomy:'DEU',joshua:'JOS',judges:'JDG',ruth:'RUT',
  '1 samuel':'1SA','2 samuel':'2SA','1 kings':'1KI','2 kings':'2KI','1 chronicles':'1CH','2 chronicles':'2CH',ezra:'EZR',nehemiah:'NEH',esther:'EST',job:'JOB',psalm:'PSA',psalms:'PSA',proverbs:'PRO',ecclesiastes:'ECC','song of songs':'SOL','song of solomon':'SOL',isaiah:'ISA',jeremiah:'JER',lamentations:'LAM',ezekiel:'EZE',daniel:'DAN',hosea:'HOS',joel:'JOE',amos:'AMO',obadiah:'OBA',jonah:'JON',micah:'MIC',nahum:'NAH',habakkuk:'HAB',zephaniah:'ZEP',haggai:'HAG',zechariah:'ZEC',malachi:'MAL',
  matthew:'MAT',mark:'MAR',luke:'LUK',john:'JOH',acts:'ACT',romans:'ROM','1 corinthians':'1CO','2 corinthians':'2CO',galatians:'GAL',ephesians:'EPH',philippians:'PHI',colossians:'COL','1 thessalonians':'1TH','2 thessalonians':'2TH','1 timothy':'1TI','2 timothy':'2TI',titus:'TIT',philemon:'PHM',hebrews:'HEB',james:'JAM','1 peter':'1PE','2 peter':'2PE','1 john':'1JO','2 john':'2JO','3 john':'3JO',jude:'JUD',revelation:'REV',
};
type PublishedReferences = {
  body?: string;
  scriptureReading?: { reference: string };
  references?: string[];
  blocks?: { type: string; text: string }[];
};

const books = Object.keys(kjvBooks).sort((a, b) => b.length - a.length).map(book => book.replaceAll(" ", "\\s+")).join("|");
const citations = new RegExp(`(?<![\\p{L}\\d])(${books})\\s+([1-9]\\d{0,2})(?::([1-9]\\d{0,2})(?:\\s*[-–—]\\s*([1-9]\\d{0,2}))?)?(?![\\p{L}\\d:]|\\s*[-–—]\\s*\\d)`, "giu");

export function publishedStudyReferences(payload: PublishedReferences) {
  const legacyPassage = payload.body?.split(/\n\s*\n/).find(text => /^Scripture:/i.test(text));
  const scriptureBlocks = payload.blocks?.filter(block => block.type === "scripture").map(block => block.text) ?? [];
  const references = new Map<string, string>();
  for (const source of [payload.scriptureReading?.reference, legacyPassage, ...scriptureBlocks, ...(payload.references ?? [])]) {
    if (!source) continue;
    const text = source.replace(/https?:\/\/[^\s)]+/gi, "");
    for (const match of text.matchAll(citations)) {
      const [, displayBook, chapter, first, last] = match;
      if (!displayBook || !chapter) continue;
      const book = displayBook.replace(/\s+/g, " ");
      const key = `${kjvBooks[book.toLowerCase()]} ${chapter}:${first ?? ""}-${last ?? ""}`;
      if (references.has(key)) continue;
      const verses = first ? `:${first}${last ? `–${last}` : ""}` : "";
      references.set(key, `${book} ${chapter}${verses}`);
      if (references.size === 12) return [...references.values()];
    }
  }
  return [...references.values()];
}
