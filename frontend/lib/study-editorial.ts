export type StudyEditorialWarning = {
  code: "duplicate-heading" | "duplicate-prayer" | "malformed-reference" | "missing-metadata" | "repeated-word";
  field: string;
  location: string;
  message: string;
};

const proseFields = [
  ["body", "Study body"],
  ["reflection", "Reflection"],
  ["discussionQuestion", "Discussion question"],
  ["application", "Application"],
  ["outboundPreview", "Message preview"],
] as const;

const heading = /^#{1,3}[ \t]+(.+)$/;
const prayerLabel = /^(?:(?:opening|closing) )?prayer[ \t]*:/i;
const prayerHeading = /^(?:(?:opening|closing) )?prayer$/i;
const repeatedWord = /\b(the|a|an|and|or|of|for|with)[ \t]+\1\b/i;
const citation = /^(?:(?:[1-4]|i{1,3})[ \t]*)?\p{L}[\p{L}.'’]*(?:[ \t]+\p{L}[\p{L}.'’]*)*[ \t]+(\d.*)$/iu;
const passageRange = /^(\d{1,3})(?::(\d{1,3})[a-d]?)?(?:\s*[-–—]\s*(\d{1,3})(?::(\d{1,3})[a-d]?)?)?$/i;

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalized(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

function isSourceLink(value: string): boolean {
  const markdown = /^\[[^\]]+\]\((https?:\/\/[^\s)]+)\)$/i.exec(value);
  const url = markdown?.[1] ?? value;
  if (!/^https?:\/\/[^\s]+$/i.test(url)) return false;
  try {
    return Boolean(new URL(url).hostname);
  } catch {
    return false;
  }
}

function validRange(part: string): boolean {
  const match = passageRange.exec(part.trim());
  if (!match) return false;
  const [, start, startVerse, end, endVerse] = match;
  if (match.slice(1).some(value => value !== undefined && Number(value) < 1)) return false;
  if (end === undefined) return true;
  if (startVerse !== undefined && endVerse === undefined) return Number(end) >= Number(startVerse);
  return Number(end) > Number(start) ||
    (Number(end) === Number(start) && Number(endVerse ?? 0) >= Number(startVerse ?? 0));
}

// Check citation structure only. The existing review workflow verifies Scripture text.
function isCitation(value: string): boolean {
  const passageList = value
    .replace(/\s+\([A-Za-z][A-Za-z\d -]{1,20}\)$/, "")
    .replace(/\s+(?:KJV(?: 1769)?|NKJV|NIV|ESV|NASB|NLT|CSB|NRSV|RSV)$/, "");
  return passageList.split(";").every((part, index) => {
    const item = part.trim();
    const numbers = citation.exec(item)?.[1] ?? (index > 0 ? item : "");
    return numbers.split(",").every(validRange);
  });
}

/** Advisory checks on the supplied payload. Warning order follows the source fields. */
export function checkStudyEditorial(payload: Record<string, unknown>): StudyEditorialWarning[] {
  const warnings: StudyEditorialWarning[] = [];
  const headings = new Map<string, string>();
  const prayers = new Map<string, string>();
  const blockReferences = new Set<string>();
  const blockParagraphs = new Set<string>();
  let hasPassage = false;
  const blocks: unknown[] = Array.isArray(payload.blocks) ? payload.blocks : [];

  function warn(code: StudyEditorialWarning["code"], field: string, location: string, message: string) {
    warnings.push({ code, field, location, message });
  }

  function checkDuplicate(value: string, field: string, location: string, kind: "heading" | "prayer") {
    const key = normalized(value);
    if (!key) return;
    const seen = kind === "heading" ? headings : prayers;
    const first = seen.get(key);
    if (first) {
      warn(kind === "heading" ? "duplicate-heading" : "duplicate-prayer", field, location,
        `This ${kind} also appears in ${first}. Check whether the repetition is intentional.`);
    } else {
      seen.set(key, location);
    }
  }

  function checkReference(value: unknown, field: string, location: string, allowLinks = false): boolean {
    const candidate = text(value);
    if (allowLinks && isSourceLink(candidate)) return false;
    if (!isCitation(candidate)) {
      warn("malformed-reference", field, location, "Check the Scripture citation format, such as John 3:16 or Psalm 23.");
    }
    return Boolean(candidate);
  }

  function checkProse(value: string, field: string, location: string, source?: "block" | "prayer" | "legacy") {
    const paragraphs = value.split(/\n\s*\n/);
    for (const [index, paragraph] of paragraphs.entries()) {
      if (source === "block" || source === "prayer") blockParagraphs.add(paragraph.trim());
      if (source === "legacy" && blockParagraphs.has(paragraph.trim())) continue;
      const paragraphField = `${field}.paragraphs.${index}`;
      const paragraphLocation = paragraphs.length > 1 ? `${location}, paragraph ${index + 1}` : location;
      const firstLine = paragraph.split(/\r?\n/, 1)[0];
      const title = heading.exec(firstLine)?.[1]?.trim();
      if (title) {
        checkDuplicate(title, `${paragraphField}.heading`, `${paragraphLocation} heading`, "heading");
      }
      const inlinePrayer = prayerLabel.test(paragraph);
      if (source !== "prayer" && (inlinePrayer || (title && prayerHeading.test(title)))) {
        const afterLabel = inlinePrayer ? paragraph.replace(prayerLabel, "") : paragraph.slice(firstLine.length);
        const prayer = afterLabel.trim() || paragraphs[index + 1]?.trim() || "";
        if (!heading.test(prayer) && !prayerLabel.test(prayer)) {
          checkDuplicate(prayer, paragraphField, paragraphLocation, "prayer");
        }
      }
      const repeat = repeatedWord.exec(paragraph)?.[1];
      if (repeat) {
        warn("repeated-word", paragraphField, paragraphLocation,
          `Check whether “${repeat}” is repeated by mistake.`);
      }
    }
  }

  function checkActivity(value: unknown, field: string, location: string) {
    if (!value) return;
    const activity = record(value);
    checkReference(activity.reference, `${field}.reference`, `${location} reference`);
    checkProse(text(activity.prompt), `${field}.prompt`, `${location} prompt`);
    checkProse(text(activity.explanation), `${field}.explanation`, `${location} explanation`);
  }

  if (!text(payload.title)) {
    warn("missing-metadata", "title", "Study title", "Add a title for this study.");
  }
  if (typeof payload.audience === "string" && !text(payload.audience)) {
    warn("missing-metadata", "audience", "Study audience", "Name the intended audience for this study.");
  }
  if (payload.image && !text(record(payload.image).altText)) {
    warn("missing-metadata", "image.altText", "Study image", "Add alternative text describing the image.");
  }

  for (const [index, value] of blocks.entries()) {
    const block = record(value);
    const field = `blocks.${index}`;
    const location = `Section ${index + 1}`;
    const title = text(block.title);
    const prose = text(block.text);
    if (title) {
      checkDuplicate(title, `${field}.title`, `${location} title`, "heading");
    } else {
      warn("missing-metadata", `${field}.title`, location, "Add a section title.");
    }
    if (block.type === "scripture") {
      for (const [line, raw] of prose.split(/\r?\n/).entries()) {
        const reference = raw.trim();
        if (!reference) continue;
        blockReferences.add(reference);
        if (checkReference(reference, `${field}.text.${line}`, `${location} Scripture, line ${line + 1}`, true)) {
          hasPassage = true;
        }
      }
    } else {
      if (block.type === "prayer") {
        checkDuplicate(prose.replace(prayerLabel, ""), `${field}.text`, location, "prayer");
      }
      checkProse(prose, `${field}.text`, location, block.type === "prayer" ? "prayer" : "block");
    }
    checkActivity(block.quiz, `${field}.quiz`, `${location} quiz`);
    checkActivity(block.matching, `${field}.matching`, `${location} matching activity`);
  }

  const references: unknown[] = Array.isArray(payload.references) ? payload.references : [];
  for (const [index, value] of references.entries()) {
    if (!blockReferences.has(text(value)) &&
      checkReference(value, `references.${index}`, `Scripture references, entry ${index + 1}`, true)) {
      hasPassage = true;
    }
  }
  if (payload.scriptureReading) {
    const reference = record(payload.scriptureReading).reference;
    const alreadyChecked = text(reference) && (blockReferences.has(text(reference)) || references.includes(reference));
    if (alreadyChecked || checkReference(reference, "scriptureReading.reference", "Scripture reading reference")) {
      hasPassage = true;
    }
  }

  if (!blocks.length) {
    const scripture = text(payload.body).split(/\n\s*\n/).find(paragraph => /^Scripture:/i.test(paragraph));
    if (scripture && !hasPassage) {
      hasPassage = checkReference(scripture.replace(/^Scripture:\s*/i, ""), "body.scripture", "Study body Scripture");
    }
  }
  if (!hasPassage) {
    warn("missing-metadata", "references", "Scripture references", "Add a Scripture reference for the study’s passage.");
  }

  // Modular studies project their text into legacy fields as well.
  for (const [field, location] of proseFields) {
    checkProse(text(payload[field]), field, location, field === "outboundPreview" ? undefined : "legacy");
  }
  if (!blocks.some(block => record(block).quiz)) checkActivity(payload.quiz, "quiz", "Review quiz");
  if (!blocks.some(block => record(block).matching)) checkActivity(payload.matching, "matching", "Matching activity");
  return warnings;
}
