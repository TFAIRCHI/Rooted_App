import { memoryVerseKey, memoryVerseReferences, type MemoryVerseReadings } from '../../contracts/study-memory-verses.js';
import { resolveKjv } from '../integrations/kjv.js';

export function resolveMemoryVerses(references: string[]): MemoryVerseReadings {
  const resolved: MemoryVerseReadings = {};
  for (const reference of new Set(references.slice(0, 12))) {
    const reading = resolveKjv(reference);
    if (!reading) continue;
    resolved[memoryVerseKey(reference)] = {
      reference: reading.reference,
      text: reading.verses.map(verse => verse.text).join(' '),
    };
  }
  return resolved;
}

export function studyMemoryVerses(study: Parameters<typeof memoryVerseReferences>[0]) {
  return resolveMemoryVerses(memoryVerseReferences(study));
}
