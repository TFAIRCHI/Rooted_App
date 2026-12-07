import { contentPayloadSchema } from '../../contracts/payloads.js';
import { demand } from '../api/errors.js';
import { applyStudyEdit } from './cowriter-study-edits.js';
import { studyBlocks, type StudyContent } from './cowriter-video-evidence.js';

const legacySections = {
  scripture: { id: '00000000-0000-4000-8000-000000000001', field: 'references' },
  introduction: { id: '00000000-0000-4000-8000-000000000002', field: 'body' },
  discussion: { id: '00000000-0000-4000-8000-000000000003', field: 'discussionQuestion' },
  reflection: { id: '00000000-0000-4000-8000-000000000004', field: 'reflection' },
  application: { id: '00000000-0000-4000-8000-000000000005', field: 'application' },
} as const;

export function conversationalSections(content: StudyContent) {
  if (content.blocks?.length) return content.blocks;
  return studyBlocks(content).map(block => ({ ...block, id: legacySections[block.type as keyof typeof legacySections].id }));
}

export function replaceConversationalSection(content: StudyContent, action: { index: number; blockId: string; title: string; text: string }) {
  const sections = conversationalSections(content);
  const target = sections[action.index];
  demand(target?.id === action.blockId, 409, 'section_unavailable', 'This section is no longer the selected section.');
  const edited = applyStudyEdit({ ...content, blocks: sections }, {
    summary: 'Replace one study section',
    changes: [{ placement: 'replace_section', section: action.index, title: action.title, text: action.text }],
  }, action.blockId);
  if (content.blocks?.length) return edited;
  const legacy = legacySections[target.type as keyof typeof legacySections];
  demand(legacy && legacy.field !== 'references', 422, 'section_unavailable', 'Select an editable teaching section.');
  return contentPayloadSchema.parse({ ...content, [legacy.field]: edited.blocks![action.index]!.text });
}
