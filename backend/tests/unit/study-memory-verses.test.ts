import assert from 'node:assert/strict';
import { test } from 'node:test';
import { memoryVerseReferences, memoryVerseText } from '../../contracts/study-memory-verses.js';
import { resolveKjv } from '../../src/integrations/kjv.js';
import { studyMemoryVerses } from '../../src/modules/study-memory-verses.js';

test('a saved memory verse placeholder renders the exact KJV text and its citation', () => {
  const text = 'Memory verse: John 14:27. Read and verify the supplied KJV context before use.';
  const study = {references:['Psalm 23:5'], blocks:[{title:'Memory verse', text}]};
  assert.deepEqual(memoryVerseReferences(study), ['John 14:27']);
  const verse = resolveKjv('John 14:27')!.verses[0]!.text;
  const readings = studyMemoryVerses(study);
  assert.equal(memoryVerseText(text, readings, 'Memory verse'), verse + '\n\n**John 14:27 · KJV 1769**');
  assert.equal(memoryVerseText(text, {}, 'Memory verse'), 'John 14:27');
});

test('inline memory references preserve surrounding study text and leave unmarked passages alone', () => {
  const plain = 'Read John 14:27 before discussing the theme.';
  const body = plain + '\n\n**Memory verse:** Philippians 4:6–7\n\nClose in prayer.';
  const readings = studyMemoryVerses({body});
  assert.deepEqual(memoryVerseReferences({body}), ['Philippians 4:6-7']);
  assert.equal(memoryVerseText(plain, readings), plain);
  const displayed = memoryVerseText(body, readings);
  assert.ok(displayed.startsWith(plain));
  assert.ok(displayed.endsWith('Close in prayer.'));
  assert.match(displayed, /the peace of God/i);
  assert.deepEqual(studyMemoryVerses({body:'Memory verse: John 92:3'}), {});
});
