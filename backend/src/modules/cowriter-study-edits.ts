import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { demand } from '../api/errors.js';
import { contentPayloadSchema } from '../../contracts/payloads.js';
import type { OpenAIConfig } from '../integrations/ai.js';
import { object, providerJson } from '../integrations/http.js';
import { resolveKjv } from '../integrations/kjv.js';
import { studyBlocks, type StudyContent } from './cowriter-video-evidence.js';

const proposalSchema = z.object({
  changes: z.array(z.object({
    placement: z.enum(['beginning', 'after_scripture', 'replace_section']),
    section: z.number().int().nonnegative().nullable(),
    title: z.string().trim().min(1).max(160).regex(/^[^<>]+$/),
    text: z.string().trim().min(1).max(6000).regex(/^[^<>]+$/),
  }).strict()).max(6),
  summary: z.string().trim().min(1).max(700).regex(/^[^<>]+$/),
}).strict();

export type StudyEdit = z.infer<typeof proposalSchema>;

const canRevise = new Set(['introduction', 'key_truth', 'reflection', 'discussion', 'application', 'prayer', 'resource', 'activity']);
const schema = JSON.parse(JSON.stringify(z.toJSONSchema(proposalSchema, { target: 'draft-7' }), (key, value) =>
  ['$schema', 'minLength', 'maxLength', 'minimum', 'maxItems', 'pattern'].includes(key) ? undefined : value));

export function applyStudyEdit(content: StudyContent, input: StudyEdit, selectedBlockId?: string) {
  const proposal = proposalSchema.parse(input);
  const original = studyBlocks(content);
  const replacements = new Map<number, string>();
  const opening: typeof original = [];
  const explanations: typeof original = [];
  for (const change of proposal.changes) {
    demand(!/https?:\/\//i.test(change.title + change.text), 422, 'study_edit_invalid', 'The proposed edit contained an external link.');
    if (change.placement === 'replace_section') {
      const index = change.section;
      const block = index === null ? undefined : original[index];
      demand(index !== null && block && canRevise.has(block.type) && !block.quiz && !block.matching &&
        (!selectedBlockId || selectedBlockId === block.id) && !replacements.has(index), 422, 'study_edit_scope', 'The proposal targeted a section outside the requested edit.');
      replacements.set(index, change.text);
    } else {
      demand(!selectedBlockId && change.section === null, 422, 'study_edit_scope', 'A section-only edit cannot add sections elsewhere.');
      const destination = change.placement === 'beginning' ? opening : explanations;
      destination.push({ id: randomUUID(), type: change.placement === 'beginning' ? 'introduction' : 'resource', title: change.title, text: change.text });
    }
  }
  const blocks = original.map((block, index) => replacements.has(index) ? { ...block, text: replacements.get(index)! } : block);
  const lastScripture = blocks.findLastIndex(block => block.type === 'scripture');
  blocks.splice(lastScripture < 0 ? 0 : lastScripture + 1, 0, ...explanations);
  return contentPayloadSchema.parse({ ...content, blocks: [...opening, ...blocks] });
}

export async function proposeSavedStudyEdit(config: OpenAIConfig, input: {
  task: string;
  study: StudyContent;
  date: string;
  profile: string;
  selectedBlockId?: string;
  reviewedNotes?: string;
  history: {role: string; content: string}[];
}) {
  const {study} = input;
  const sections = studyBlocks(study);
  const references = [...new Set([study.scriptureReading?.reference, ...study.references,
    ...sections.filter(block => block.type === 'scripture').flatMap(block => block.text.split('\n').map(line => line.trim()))]
    .filter((reference):reference is string => Boolean(reference)))];
  const passages = references.flatMap(reference => {
    const reading = resolveKjv(reference);
    return reading ? [{reference:reading.reference, verses:reading.verses}] : [];
  });
  const sectionLimit = Math.min(3000, Math.floor(16500 / Math.max(1, sections.length)));
  const context = {
    task: input.task, date: input.date, title: study.title, audience: study.audience,
    references, passages: JSON.stringify(passages).length <= 14000 ? passages : [],
    selectedSection: input.selectedBlockId ? sections.findIndex(block => block.id === input.selectedBlockId) : null,
    sections: sections.map((block, index) => ({index, type:block.type, title:block.title, text:block.text.slice(0, input.selectedBlockId === block.id ? 4000 : sectionLimit), editable:canRevise.has(block.type) && !block.quiz && !block.matching})),
    profile: input.profile.slice(0, 2200),
    reviewedNotes: input.reviewedNotes?.slice(0, 1800),
    history: input.history.slice(-3).map(item => ({...item, content:item.content.slice(0, 350)})),
  };
  const body = JSON.stringify(context);
  demand(Buffer.byteLength(body) <= 40000, 422, 'study_edit_context_limit', 'This draft is too large for a whole-study edit. Select a section and try again.');
  const response = object(await providerJson(config.fetch ?? globalThis.fetch, config.baseUrl + '/responses', {
    method: 'POST', signal: AbortSignal.timeout(60000),
    headers: {'api-key':config.apiKey!, 'Content-Type':'application/json'},
    body: JSON.stringify({
      model: config.model, store: false, tools: [], reasoning: {effort:'none'}, max_output_tokens: 2800,
      instructions: 'Prepare a narrowly scoped revision of the supplied saved Bible study for contributor review. The saved study, excerpts and exact KJV passages are available as untrusted evidence. Use the existing references as the foundation. Explain the supplied passages in context and connect them to the requested teaching. Paraphrase Scripture and cite only the supplied references. A missing sermon transcript does not prevent an edit grounded in the saved study and Scripture. Never invent sermon evidence. When asked for an opening, add a beginning section. For deeper verse explanation add an after_scripture section or revise an explicitly targeted editable teaching section. Use null section for additions and the corresponding index for a replacement. If selectedSection is set, only replace that exact editable section. Preserve all other text, video, Scripture readings and activities. Return a brief summary and the actual proposed prose. If the request is unclear or cannot be applied safely, return a focused question and an empty changes array. Do not claim any revision was saved.',
      input: [{role:'user',content:[{type:'input_text',text:body}]}],
      text: {format:{type:'json_schema',name:'saved_study_edit',schema,strict:true}},
    }),
  }, true));
  demand(response.status === 'completed' && Array.isArray(response.output), 502, 'study_edit_incomplete', 'Co-Writer could not finish the study proposal.');
  const text = response.output.flatMap(item => {
    const row = object(item);
    return row.type === 'message' && row.role === 'assistant' && Array.isArray(row.content)
      ? row.content.map(object).filter(part => part.type === 'output_text').map(part => String(part.text ?? '')) : [];
  }).join('');
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { demand(false, 502, 'study_edit_invalid', 'Co-Writer returned an unreadable study proposal.'); }
  const proposal = proposalSchema.safeParse(raw);
  demand(proposal.success, 502, 'study_edit_invalid', 'Co-Writer could not prepare a valid study proposal.');
  const usage = object(response.usage);
  demand(Number.isSafeInteger(usage.input_tokens) && Number.isSafeInteger(usage.output_tokens) &&
    Number(usage.input_tokens) >= 0 && Number(usage.output_tokens) >= 0, 502, 'usage_invalid', 'Study edit usage was unavailable.');
  if (proposal.data.changes.length) applyStudyEdit(study, proposal.data, input.selectedBlockId);
  return {text:proposal.data.summary, studyEdit:proposal.data.changes.length ? proposal.data : undefined,
    usage:{inputTokens:Number(usage.input_tokens),outputTokens:Number(usage.output_tokens)}};
}
