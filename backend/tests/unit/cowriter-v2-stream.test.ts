import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sseData } from '../../contracts/sse.js';
import { advisoryPreview } from '../../src/modules/cowriter-v2-stream.js';
import { collectResponsesStream } from '../../src/integrations/responses-stream.js';
import { CowriterAdapter } from '../../src/integrations/cowriter.js';
import { inspectPcmWav } from '../../src/modules/cowriter-v2-audio.js';
import { relevantExcerpts } from '../../src/modules/cowriter-v2-source-retrieval.js';
import { converse } from '../../src/modules/cowriter-v2-orchestrator.js';
import { ApiError } from '../../src/api/errors.js';
import { IntegrationError } from '../../src/integrations/errors.js';
import { readScannedPage } from '../../src/integrations/cowriter-ocr.js';
import { visualAnchor } from '../../contracts/cowriter-v2.js';
import { z } from 'zod';
import { capabilityRegistry } from '../../src/modules/intelligence-capabilities.js';

test('a domain registers a typed authorized capability and can expand discovery without orchestrator changes', async () => {
  const registry = capabilityRegistry<{ capabilities: string[] }, { member: { capabilities: string[] } }, { facts: { total: number } }>(
    z.object({ facts: z.object({ total: z.number().int() }) }),
  );
  registry.register('test-domain', 'synthetic.count', {
    description: 'Count a bounded synthetic list.', effect: 'read', confirmation: 'none',
    input: z.object({ values: z.array(z.string()).max(2) }),
    run: async (_scope, input) => ({ facts: { total: input.values.length } }),
  }, { permissions: ['test:read'] });
  const member = { capabilities: ['test:read'] };
  assert.equal(registry.menu({ capabilities: [] }).length, 0);
  await assert.rejects(registry.execute({ member: { capabilities: [] } }, 'synthetic.count', { values: [] }), { code: 'capability_restricted' });
  await assert.rejects(registry.execute({ member }, 'synthetic.count', { values: [1] }), { code: 'capability_input' });
  let round = 0;
  const result = await converse(async input => {
    const context = input.context as { observations: { facts: unknown }[] };
    const decision = [() => ({ kind: 'discover', domain: 'test-domain' }),
      () => ({ kind: 'capability', name: 'synthetic.count', input: { values: ['one'] } }),
      () => {
        assert.deepEqual(context.observations[0]?.facts, { total: 1 });
        return { kind: 'respond', text: 'The list has one item.' };
      }][round++]!();
    return { text: JSON.stringify(decision), usage: { inputTokens: 1, outputTokens: 1 } };
  }, { task: 'Count this list', context: {}, history: [], sourceCitations: [], catalog: registry.menu(member) },
  (name, input) => registry.execute({ member }, name, input));
  assert.equal(result.result.status, 'succeeded');
  assert.deepEqual(result.usage.discovered, ['test-domain']);
  assert.deepEqual(result.usage.selected, [{ name: 'synthetic.count', outcome: 'read' }]);
});

test('budget exhaustion retains verified discovery without re-running an operation', async () => {
  const result = await converse(async () => ({
    text: '{"kind":"capability","name":"synthetic.read","input":{}}', usage: { inputTokens: 1, outputTokens: 1 },
  }), { task: 'Review the data', context: {}, history: [], sourceCitations: [],
    catalog: [{ name: 'synthetic.read', nameForPeople: 'Read', description: 'Read safe data', domain: 'example', version: 1,
      effect: 'read', confirmation: 'none' }], domains: ['example'] },
  async () => ({ facts: { count: 3 } }));
  assert.equal(result.result.status, 'recoverable_failure');
  assert.equal(result.result.effectState, 'none');
  assert.match(result.result.text, /Retry this message/);
  assert.equal(result.usage.selected?.length, 1);
  assert.equal(result.usage.reusedReads, 1);
  assert.equal(result.resumeReads.length, 1);
  assert.deepEqual(result.usage.offered?.at(-1), []);
});

test('an interrupted provider reply is retried inside the original turn', async () => {
  let calls = 0;
  let recoveries = 0;
  const settled = await converse(async () => {
    if (++calls === 1) throw new IntegrationError('AI_STREAM_INTERRUPTED', 'fixture disconnect', 502);
    return { text: '{"kind":"respond","text":"Let’s start with the prayer."}', usage: { inputTokens: 10, outputTokens: 10 } };
  }, { task: 'Help with a prayer', history: [], context: {}, sourceCitations: [], recovering: () => { recoveries++; } }, async () => {
    assert.fail('An advisory request should not dispatch an operation');
  });
  assert.equal(settled.result.effectState, 'none');
  assert.equal(settled.result.status, 'succeeded');
  assert.equal(settled.usage.calls, 2);
  assert.equal(settled.usage.complete, false);
  assert.equal(recoveries, 1);
});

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

test('an unavailable action yields a bounded safe alternative with no saved effect', async () => {
  let rounds = 0;
  let dispatches = 0;
  const result = await converse(async input => {
    rounds++;
    if (rounds === 2) assert.match(JSON.stringify(input.context), /unsupported_capability/);
    return { text: rounds === 1 ? '{"kind":"capability","name":"delivery.external","input":{}}'
      : '{"kind":"respond","text":"I can draft a note for you to share."}', usage: { inputTokens: 2, outputTokens: 2 } };
  }, { task: 'Share this by another channel', history: [], context: {}, sourceCitations: [] }, async () => {
    dispatches++;
    throw new ApiError(422, 'unsupported_capability', 'This is unavailable.');
  });
  assert.equal(result.result.effectState, 'none');
  assert.match(result.result.text, /draft a note/);
  assert.equal(dispatches, 1);
  assert.equal(rounds, 2);
});

test('two grounded reads leave room for one pure plan proposal in the final model response', async () => {
  const tools = ['scripture.resolve', 'study.search', 'plan.propose'];
  const observed: string[] = [];
  const result = await converse(async input => {
    const name = tools[observed.length]!;
    if (name === 'plan.propose') assert.match(JSON.stringify(input.context), /finalPlanProposals/);
    return { text: JSON.stringify({ kind: 'capability', name, input: {} }), usage: { inputTokens: 2, outputTokens: 2 } };
  }, { task: 'Build on those two sources', history: [], context: {}, sourceCitations: [] }, async name => {
    observed.push(name);
    if (name !== 'plan.propose') return { facts: { grounded: true } };
    return { facts: null, artifact: { visible: { kind: 'plan.v1', plan: {
      title: 'Study plan', audience: 'Adults', days: [{ date: '2026-12-07', title: 'Prayer', objective: 'Reflect', discussion: 'What helps?', references: [] }],
    } } } };
  });
  assert.deepEqual(observed, tools);
  assert.equal(result.result.effectState, 'staged');
  assert.equal(result.usage.calls, 3);
});

test('visual timeline accepts ordered anchors and preserves existing single-frame inputs', () => {
  assert.ok(visualAnchor.safeParse({ kind: 'video_frame', atMs: 500 }).success);
  assert.ok(visualAnchor.safeParse({ kind: 'video_frame', atMs: 500, sampleTimesMs: [500, 900, 1300] }).success);
  assert.equal(visualAnchor.safeParse({ kind: 'video_frame', atMs: 500, sampleTimesMs: [500, 1300, 900] }).success, false);
});

test('OCR reads lines and marks uncertain text as partial', async () => {
  const result = await readScannedPage(Buffer.from('fixture'), 'https://example.cognitiveservices.azure.com', {
    token: 'fixture', fetch: async url => {
      assert.match(String(url), /features=read/);
      return Response.json({ modelVersion: '2024-02-01', readResult: { blocks: [{ lines: [
        { text: 'Read Mark 1:35.', words: [{ confidence: 0.95 }] },
        { text: 'Unreadable words', words: [{ confidence: 0.2 }] },
      ] }] } });
    },
  });
  assert.deepEqual(result, { model: '2024-02-01', text: 'Read Mark 1:35.', partial: true });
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
