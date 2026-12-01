type PublishedReferences = {
  body?: string;
  scriptureReading?: { reference: string };
  references?: string[];
};

export function publishedStudyReferences(payload: PublishedReferences) {
  const legacyPassage = payload.body?.split(/\n\s*\n/).find(text => /^Scripture:/i.test(text))
    ?.replace(/^Scripture:\s*/i, "").split(/\n|\s[·;]\s/);
  const references = new Map<string, string>();
  for (const value of [payload.scriptureReading?.reference, ...(legacyPassage ?? []), ...(payload.references ?? [])]) {
    const reference = value?.trim();
    if (!reference || !/^[\p{L}\d]([^\n]*\s)\d/iu.test(reference) || /https?:\/\//i.test(reference)) continue;
    const key = reference.toLowerCase().replace(/\s+/g, " ");
    if (!references.has(key)) references.set(key, reference);
  }
  return [...references.values()];
}
