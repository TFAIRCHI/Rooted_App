import { studyNarrationSteps, studyNarrationText } from "../../backend/contracts/study-narration";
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
  const steps = studyNarrationSteps(payload);
  const parts = steps.length
    ? steps.flatMap(step => step.kind === "audio" ? [step.text] : [])
    : [studyNarrationText(payload)];
  if (parts.some(text => !text || text.length > 8000 || text.split(/\s+/).length > 1200)) return null;
  const words = parts.reduce((total, text) => total + text.split(/\s+/).length, 0);
  const videoSeconds = (payload.blocks ?? []).reduce((total, block) =>
    total + (block.video ? block.video.endSeconds - block.video.startSeconds : 0), 0);
  return Math.ceil(words / 130 + videoSeconds / 60);
}
