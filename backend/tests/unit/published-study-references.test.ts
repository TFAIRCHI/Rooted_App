import assert from 'node:assert/strict';
import test from 'node:test';
import { publishedStudyReferences } from '../../contracts/published-study-references.js';
import { resolveKjv, resolvePublishedKjv } from '../../src/integrations/kjv.js';

test('published Scripture extracts citations from legacy teaching and memory labels', () => {
  const references = publishedStudyReferences({
    blocks: [
      { type: 'scripture', text: 'The shepherd in Psalm 23 remains with His people.' },
      { type: 'scripture', text: 'Memory verse: John 15:11' },
    ],
    references: ['An illustration with 3 children.', 'Memory verse: John 15:11', 'https://example.test/John%2015:11'],
  });
  assert.deepEqual(references, ['Psalm 23', 'John 15:11']);
  assert.equal(resolvePublishedKjv(references[0]!)?.length, 6);
  assert.match(resolvePublishedKjv(references[0]!)?.[0]?.text ?? '', /The LORD \[is\] my shepherd/);
  assert.match(resolvePublishedKjv(references[1]!)?.[0]?.text ?? '', /that my joy might remain in you/);
  assert.equal(resolveKjv('Psalm 23'), null);
});

test('primary saved citation comes first and aliases collapse while invalid text stays out', () => {
  const references = publishedStudyReferences({
    scriptureReading: { reference: '1 John 4:8 — 9' },
    body: 'Scripture: Psalms 23\nJohn 15:11',
    references: ['Psalm 23', 'not a passage Jethro 7', 'John 15:0', 'John 15:11'],
  });
  assert.deepEqual(references, ['1 John 4:8–9', 'Psalms 23', 'John 15:11']);
  assert.equal(resolvePublishedKjv(references[0]!)?.length, 2);
});
