import type { ContentPayload } from "./generated/contracts";

export type ContentDraft = Pick<ContentPayload, "title" | "body" | "reflection" | "discussionQuestion" | "application" | "outboundPreview"> & { distribution?:ContentPayload["distribution"]; blocks?:ContentPayload["blocks"]; audience?:string; referencesText?: string; featuredVerse?: number; quiz?: ContentPayload["quiz"] | null; matching?: ContentPayload["matching"] | null };

export function contentPayload(draft: ContentDraft, existing: Record<string, unknown> = {}): ContentPayload {
  const references = existing.references;
  const { referencesText, featuredVerse, quiz, matching, ...fields } = draft;
  const scriptureReading = existing.scriptureReading as ContentPayload["scriptureReading"] | undefined;
  const retained={...existing};if(quiz===null)delete retained.quiz;if(matching===null)delete retained.matching;
  return { ...retained, schemaVersion: 1, ...fields, ...(quiz?{quiz}:{}), ...(matching?{matching}:{}), ...(scriptureReading ? { scriptureReading: { ...scriptureReading, featuredVerse: featuredVerse ?? scriptureReading.featuredVerse } } : {}), references: referencesText === undefined ? Array.isArray(references) && references.every(reference => typeof reference === "string") ? references : [] : referencesText.split("\n").map(reference => reference.trim()).filter(Boolean) };
}
