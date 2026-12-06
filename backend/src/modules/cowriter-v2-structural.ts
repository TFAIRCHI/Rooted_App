import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { contentPayloadSchema, studyMatchingSchema, studyQuizSchema, studyTextBlockSchema } from '../../contracts/payloads.js';
import { demand } from '../api/errors.js';
import { resolveKjv } from '../integrations/kjv.js';
import { conversationalSections } from './cowriter-v2-revision.js';
import { reconcileStudyBlocks } from './study-blocks.js';
import type { StudyContent } from './cowriter-video-evidence.js';

const text = z.string().trim().min(1).max(3000).regex(/^[^<>]+$/);
const title = z.string().trim().min(1).max(200).regex(/^[^<>\r\n]+$/);
const component = z.union([z.uuid(), title]);
const location = z.union([z.enum(['start', 'end']), z.strictObject({ before: component }), z.strictObject({ after: component })]);
const teachingContent = {
  title, text, quiz: studyQuizSchema.optional(), matching: studyMatchingSchema.optional(),
};
export const structuralOperation = z.discriminatedUnion('op', [
  z.strictObject({ op: z.literal('add'), type: z.enum(studyTextBlockSchema.shape.type.options), ...teachingContent, at: location.optional() }),
  z.strictObject({ op: z.literal('update'), component, title: title.optional(), text: text.optional(), quiz: studyQuizSchema.optional(), matching: studyMatchingSchema.optional() }),
  z.strictObject({ op: z.literal('remove'), component }),
  z.strictObject({ op: z.literal('move'), component, at: location }),
  z.strictObject({ op: z.literal('metadata'), title: title.optional(), audience: title.optional(), outboundPreview: text.max(2000).optional(), featuredVerse: z.number().int().positive().optional() }),
  z.strictObject({ op: z.literal('restore'), revisionId: z.union([z.uuid(), z.literal('previous')]) }),
  z.strictObject({ op: z.literal('image'), assetId: z.uuid().nullable(), altText: z.string().trim().min(10).max(500).optional() }),
  z.strictObject({ op: z.literal('video'), sourceId: z.uuid(), candidateId: z.uuid(), at: location.optional(), replace: component.optional() }),
]);
export const structuralInput = z.strictObject({
  studyId: z.uuid().optional(), revisionId: z.uuid(), operations: z.array(structuralOperation).min(1).max(10),
});
type Operation = z.infer<typeof structuralOperation>;
type Block = NonNullable<StudyContent['blocks']>[number];
export type StructureChange = { label: string; before?: string; after?: string };

function verifiedBlock(block: Block) {
  if (block.type === 'scripture') {
    const passages = block.text.split(/\n/).map(reference => resolveKjv(reference.trim()));
    demand(passages.length <= 30 && passages.every(Boolean), 422, 'structural_input', 'Use verified Scripture references, one per line.');
    return { ...block, text: passages.map(passage => passage!.reference).join('\n') };
  }
  demand(![block.title, block.text].some(value => /https?:\/\//i.test(value)), 422, 'structural_input', 'Choose a verified source for a media link.');
  demand(!(block.quiz && block.matching), 422, 'structural_input', 'Choose one structured activity per component.');
  return block;
}

export function prepareStructure(current: StudyContent, operations: Operation[], recovered?: StudyContent, verifiedVideos: ReadonlyMap<string, NonNullable<Block['video']>> = new Map()) {
  let payload = { ...current };
  let blocks = [...conversationalSections(current)];
  let changedBlocks = false;
  let featuredVerse: number | undefined;
  const changes: StructureChange[] = [];
  function find(reference: string) {
    const matches = blocks.filter(block => block.id === reference || block.title.localeCompare(reference, undefined, { sensitivity: 'accent' }) === 0);
    demand(matches.length === 1, 422, 'structural_input', 'Choose one component from the current draft. If titles repeat, use the component reference from the study.');
    return matches[0]!;
  }
  function place(block: Block, at: z.infer<typeof location> = 'end') {
    if (at === 'end') blocks.push(block);
    else if (at === 'start') blocks.unshift(block);
    else {
      const anchor = find('before' in at ? at.before : at.after);
      blocks.splice(blocks.indexOf(anchor) + ('after' in at ? 1 : 0), 0, block);
    }
  }
  for (const operation of operations) {
    switch (operation.op) {
      case 'add': {
        const block = verifiedBlock({ id: randomUUID(), type: operation.type, title: operation.title, text: operation.text, quiz: operation.quiz, matching: operation.matching });
        place(block, operation.at);
        changes.push({ label: `Add ${block.title}`, after: block.text });
        changedBlocks = true;
        break;
      }
      case 'update': {
        const block = find(operation.component);
        demand(block.type !== 'video_segment', 422, 'structural_input', 'Use the reviewed video source to replace a video range.');
        const { op: _op, component: _component, ...fields } = operation;
        const updated = verifiedBlock({ ...block, ...fields });
        blocks[blocks.indexOf(block)] = updated;
        changes.push({ label: `Update ${block.title}`, before: block.text, after: updated.text });
        changedBlocks = true;
        break;
      }
      case 'remove': {
        const block = find(operation.component);
        blocks.splice(blocks.indexOf(block), 1);
        changes.push({ label: `Remove ${block.title}`, before: block.text });
        changedBlocks = true;
        break;
      }
      case 'move': {
        const block = find(operation.component);
        const from = blocks.indexOf(block);
        blocks.splice(from, 1);
        place(block, operation.at);
        changes.push({ label: `Move ${block.title}`, before: `Position ${from + 1}`, after: `Position ${blocks.indexOf(block) + 1}` });
        changedBlocks = true;
        break;
      }
      case 'metadata':
        for (const field of ['title', 'audience', 'outboundPreview'] as const) {
          const next = operation[field];
          if (next === undefined) continue;
          changes.push({ label: { title: 'Study title', audience: 'Audience', outboundPreview: 'Study preview' }[field], before: payload[field], after: next });
          payload[field] = next;
        }
        featuredVerse = operation.featuredVerse ?? featuredVerse;
        break;
      case 'restore':
        demand(recovered && operations.length === 1, 422, 'structural_input', 'Restore one verified version at a time.');
        {
          const previous = new Map(blocks.map(block => [block.id, block]));
          const next = conversationalSections(recovered);
          changes.push({ label: 'Restore an earlier draft', before: blocks.map(block => block.title).join(' → '), after: next.map(block => block.title).join(' → ') });
          for (const block of next) {
            const prior = previous.get(block.id);
            if (prior?.text !== block.text || prior?.title !== block.title) changes.push({
              label: `Restore ${block.title}`, before: prior?.text.slice(0, 1500), after: block.text.slice(0, 1500),
            });
            previous.delete(block.id);
          }
          for (const block of previous.values()) changes.push({ label: `Remove ${block.title}`, before: block.text.slice(0, 1500) });
          if (current.title !== recovered.title) changes.push({ label: 'Restore study title', before: current.title, after: recovered.title });
        }
        blocks = conversationalSections(recovered);
        payload = { ...recovered, distribution: current.distribution };
        break;
      case 'image':
        demand(!operation.assetId || operation.altText, 422, 'structural_input', 'Provide accessible alternative text for the chosen image.');
        changes.push({ label: operation.assetId ? 'Attach study image' : 'Remove study image', before: payload.image?.altText, after: operation.altText });
        payload.image = operation.assetId ? { assetId: operation.assetId, altText: operation.altText! } : undefined;
        break;
      case 'video': {
        const video = verifiedVideos.get(`${operation.sourceId}:${operation.candidateId}`);
        demand(video, 422, 'structural_input', 'Choose a verified candidate from a video attached to the study.');
        const prior = operation.replace ? find(operation.replace) : undefined;
        demand(!prior || prior.type === 'video_segment', 422, 'structural_input', 'Choose an existing video component to replace.');
        const block: Block = { id: prior?.id ?? randomUUID(), type: 'video_segment', title: prior?.title ?? 'Video excerpt', text: '', video };
        if (prior && !operation.at) blocks[blocks.indexOf(prior)] = block;
        else {
          if (prior) blocks.splice(blocks.indexOf(prior), 1);
          place(block, operation.at);
        }
        changes.push({ label: prior ? 'Replace video excerpt' : 'Add video excerpt',
          before: prior?.video && `${prior.video.startSeconds}–${prior.video.endSeconds}s`,
          after: `${video.startSeconds}–${video.endSeconds}s · Pending video review` });
        changedBlocks = true;
        break;
      }
    }
  }
  if (changedBlocks) payload = reconcileStudyBlocks({ ...payload, blocks }, current);
  if (featuredVerse !== undefined) {
    const reading = payload.references.map(reference => resolveKjv(reference)).find(Boolean);
    demand(reading && reading.verses.some(verse => verse.number === featuredVerse), 422, 'structural_input', 'Choose a verse within the study’s verified primary reading.');
    changes.push({ label: 'Memory verse', after: `${reading.reference}, verse ${featuredVerse}` });
    payload.scriptureReading = { ...reading, featuredVerse };
  }
  const valid = contentPayloadSchema.safeParse(payload);
  demand(valid.success && changes.length && JSON.stringify(valid.data) !== JSON.stringify(current), 422, 'structural_input', 'The proposal does not contain a valid change to the draft.');
  return { payload: valid.data, changes };
}
