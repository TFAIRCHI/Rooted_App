import { kjvBooks } from "./kjv-books.js";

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
