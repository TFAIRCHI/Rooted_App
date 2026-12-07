export type MemoryVerseReading = { reference: string; text: string };
export type MemoryVerseReadings = Record<string, MemoryVerseReading>;

type MemoryVerseStudy = { body?: string; blocks?: {title: string; text: string}[] };
const label = /^(?:#{1,6}[ \t]+)?(?:\*\*|__)?memory[ \t]+verse\b[ \t]*(?::[ \t]*)?(?:\*\*|__)?[ \t]*(?:[:\-–—][ \t]*)?/i;
const citation = /^(?:\*\*|__)?((?:[1-3][ \t]+)?[a-z]+(?:[ \t]+[a-z]+){0,4}[ \t]+[1-9]\d{0,2}:[1-9]\d{0,2}(?:[ \t]*[-–—][ \t]*[1-9]\d{0,2})?)(?![\d:])/i;

function referenceFrom(text: string) {
  return citation.exec(text.trim())?.[1]?.replace(/[ \t]*[-–—][ \t]*/g, '-').replace(/[ \t]+/g, ' ');
}

export function memoryVerseKey(reference: string) {
  return reference.toLowerCase();
}

function memoryVerseParagraphs(text: string, title?: string) {
  const heading = title?.trim().match(label);
  return text.split(/\r?\n\s*\r?\n/).map((paragraph, index) => {
    const trimmed = paragraph.trim();
    const marker = trimmed.match(label);
    const leadingTitle = index === 0 ? heading : undefined;
    const fromTitle = leadingTitle && title ? referenceFrom(title.trim().slice(leadingTitle[0].length)) : undefined;
    const reference = marker ? referenceFrom(trimmed.slice(marker[0].length)) :
      leadingTitle ? referenceFrom(trimmed) ?? fromTitle : undefined;
    return { paragraph, reference, standalone: !!leadingTitle };
  });
}

export function memoryVerseReferences(study: MemoryVerseStudy): string[] {
  const references = new Map<string, string>();
  for (const { paragraph: _, reference } of [
    ...memoryVerseParagraphs(study.body ?? ''),
    ...(study.blocks ?? []).flatMap(block => memoryVerseParagraphs(block.text, block.title)),
  ]) {
    if (reference) references.set(memoryVerseKey(reference), reference);
    if (references.size >= 12) break;
  }
  return [...references.values()];
}

export function memoryVerseText(text: string, readings: MemoryVerseReadings, title?: string) {
  const paragraphs = memoryVerseParagraphs(text, title);
  if (!paragraphs.some(item => item.reference)) return text;
  return paragraphs.map(({paragraph, reference, standalone}) => {
    if (!reference) return paragraph;
    const reading = readings[memoryVerseKey(reference)];
    if (!reading) return (standalone ? '' : 'Memory verse: ') + reference;
    return [
      ...(standalone ? [] : ['**Memory verse**']),
      reading.text,
      '**' + reading.reference + ' · KJV 1769**',
    ].join('\n\n');
  }).join('\n\n');
}
