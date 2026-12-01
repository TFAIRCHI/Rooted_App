import { studyNarrationText } from "../../backend/contracts/study-narration";
export { publishedStudyReferences } from "../../backend/contracts/published-study-references";
import type { Publication } from "./member-server";

type StudyPayload = Publication["payload"];

export function publishedStudyDate(value: string, timeZone: string, options: Intl.DateTimeFormatOptions = { month: "long", day: "numeric", year: "numeric" }) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  try { return new Intl.DateTimeFormat("en-US", { ...options, timeZone }).format(date); }
  catch { return null; }
}

export function publishedStudyReadingMinutes(payload: StudyPayload) {
  const text = (payload.blocks?.length
    ? payload.blocks.map(block => block.text)
    : [payload.body, payload.reflection, payload.discussionQuestion, payload.application]).filter(Boolean).join(" ").trim();
  return text ? Math.ceil(text.split(/\s+/).length / 200) : null;
}

export function publishedStudyListeningMinutes(payload: StudyPayload) {
  const text = studyNarrationText(payload);
  if (!text || text.length > 8000) return null;
  const words = text.split(/\s+/).length;
  return words > 1200 ? null : Math.ceil(words / 130);
}
