import { demand } from '../api/errors.js';
import { resolveKjv } from '../integrations/kjv.js';
import { studyBlocks, type StudyContent } from './cowriter-video-evidence.js';

export type ScriptureGrounding = {
  kind: 'verified_scripture';
  conversationPlanId: string;
  groupId?: string;
};

export function scriptureWorkflowSource(references: string[]) {
  const passages = [...new Set(references)].sort().map(reference => {
    const passage = resolveKjv(reference);
    demand(passage, 422, 'batch_reference_required', 'Choose at least one verified Bible passage for each study.');
    return passage;
  });
  return {
    text: ['Verified Scripture for this agreed curriculum (KJV). Use it directly as the primary evidence, with the day objective and church guidance. No sermon is attached.',
      ...passages.map(passage => `${passage.reference} (KJV)\n${passage.verses.map(verse => `${verse.number} ${verse.text}`).join('\n')}`)].join('\n\n'),
    passages: passages.map(({ reference, digest, edition, source }) => ({ reference, digest, edition, source })),
  };
}

export function preserveScriptureDraftFields(content: StudyContent, references: string[]): StudyContent {
  if (!content.blocks?.length) return { ...content, references, distribution: undefined };
  const blocks = content.blocks.filter(block => block.type !== 'scripture');
  const fallbacks = studyBlocks({ ...content, blocks: undefined, references });
  const scripture = fallbacks.find(block => block.type === 'scripture');
  const teaching = new Set(['introduction','key_truth','resource','media','activity','quiz']);
  for (const block of fallbacks) {
    if (block.type === 'scripture') continue;
    const present = blocks.some(item => (block.type === 'introduction' ? teaching.has(item.type) : item.type === block.type) && item.text.trim());
    if (!present) blocks.push(block);
  }
  return { ...content, references, blocks: scripture ? [scripture, ...blocks] : blocks, distribution: undefined };
}
