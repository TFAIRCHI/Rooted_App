import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sseData } from '../../contracts/sse.js';
import { advisoryPreview } from '../../src/modules/cowriter-v2-stream.js';
import { collectResponsesStream } from '../../src/integrations/responses-stream.js';
import { CowriterAdapter } from '../../src/integrations/cowriter.js';
import { inspectPcmWav } from '../../src/modules/cowriter-v2-audio.js';
import { relevantExcerpts } from '../../src/modules/cowriter-v2-source-retrieval.js';
import { cowriterPreviewOwners } from '../../src/api/cowriter-v2-routes.js';

test('provider SSE preserves split bytes, line endings, partial JSON and the final receipt', async () => {
  const deltas = ['{"kind":"respond","text":"Try a **quiet minute**. ', 'Pause and pray. ', 'I saved it. More text."}'];
  const events = [
    ...deltas.map(delta => ({ type: 'response.output_text.delta', delta })),
    { type: 'response.completed', response: { id: 'provider-receipt', status: 'completed', usage: { input_tokens: 80 } } },
  ];
  const payload = new TextEncoder().encode(events.map(event => `data: ${JSON.stringify(event)}\r\n\r\n`).join(''));
  const body = new ReadableStream({ start(controller) {
    for (let at = 0; at < payload.length; at += 7) controller.enqueue(payload.slice(at, at + 7));
    controller.close();
  } });
  const visible: string[] = [];
  const receipt = await collectResponsesStream(new Response(body, { headers: { 'content-type': 'text/event-stream' } }),
    advisoryPreview(text => { visible.push(text); }));
  assert.deepEqual(visible, ['Try a **quiet minute**.', 'Try a **quiet minute**. Pause and pray.']);
  assert.equal(receipt.id, 'provider-receipt');

  const unsafe: string[] = [];
  const tool = advisoryPreview(text => { unsafe.push(text); });
  await tool('{"kind":"capability","name":"study.save","input":{"text":"I saved it. "}}');
  assert.deepEqual(unsafe, []);

  const truncated = new Response('data: {"type":"response');
  await assert.rejects(async () => { for await (const _event of sseData(truncated.body!)) { /* No complete frame. */ } }, /Incomplete/);
});

test('explicit owner preview uses the established canonical Entra grant only', () => {
  const subject = 'entra:10000000-0000-4000-8000-000000000001:10000000-0000-4000-8000-000000000002';
  assert.deepEqual([...cowriterPreviewOwners(JSON.stringify([subject]))], [subject]);
  for (const value of [undefined, subject, '["admin"]', JSON.stringify([subject, 1])]) assert.equal(cowriterPreviewOwners(value).size, 0);
});

test('provider stream rejection falls back to one settled JSON response', async () => {
  const requests: unknown[] = [];
  const adapter = new CowriterAdapter({ provider: 'azure', apiKey: 'fixture', baseUrl: 'https://fixture.openai.azure.com/openai/v1',
    model: 'fixture', fetch: async (_url, init) => {
      const { stream } = JSON.parse(String(init?.body)) as { stream?: boolean };
      requests.push(stream);
      if (stream) return new Response(null, { status: 415 });
      return Response.json({ status: 'completed', id: 'resp_fixture', model: 'fixture',
        output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Pray together.' }] }],
        usage: { input_tokens: 10, output_tokens: 3 } });
    },
  });
  const response = await adapter.chat({ task: 'Explore prayer', history: [], context: {} }, undefined,
    { onText: () => assert.fail('Settled fallback should deliver no partial text') });
  assert.equal(response.text, 'Pray together.');
  assert.deepEqual(requests, [true, undefined]);
});

test('source retrieval keeps page anchors and PCM admits only the canonical inert audio layout', () => {
  assert.deepEqual(relevantExcerpts('What does page 3 say about grace?', [
    { location: 'Page 1', text: 'General notes' }, { location: 'Page 2', text: 'Prayer outline' }, { location: 'Page 3', text: 'Grace in practice' },
  ], 1), [{ location: 'Page 3', text: 'Grace in practice' }]);
  const audio = Buffer.alloc(44 + 32000);
  audio.write('RIFF'); audio.writeUInt32LE(audio.length - 8, 4); audio.write('WAVEfmt ', 8);
  audio.writeUInt32LE(16, 16); audio.writeUInt16LE(1, 20); audio.writeUInt16LE(1, 22);
  audio.writeUInt32LE(16000, 24); audio.writeUInt32LE(32000, 28); audio.writeUInt16LE(2, 32); audio.writeUInt16LE(16, 34);
  audio.write('data', 36); audio.writeUInt32LE(32000, 40);
  assert.equal(inspectPcmWav(audio), 1);
  audio.write('JUNK', 36);
  assert.throws(() => inspectPcmWav(audio), /PCM WAV/);
});
