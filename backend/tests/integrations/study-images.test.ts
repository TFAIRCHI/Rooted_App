import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { studyImageConfig, StudyImageProvider } from '../../src/integrations/study-images.js';
import { IntegrationError } from '../../src/integrations/errors.js';

const env = {
  EXTERNAL_SERVICES_ENABLED: 'true', STUDY_IMAGE_ENABLED: 'true',
  AZURE_OPENAI_IMAGE_ENDPOINT: 'https://image-fixture.openai.azure.com',
  AZURE_OPENAI_IMAGE_API_KEY: 'fixture-secret', AZURE_OPENAI_IMAGE_DEPLOYMENT: 'gpt-image-2',
};

test('image provider requires an explicit feature gate and separate server configuration', () => {
  assert.throws(() => studyImageConfig({ ...env, STUDY_IMAGE_ENABLED: 'false' }), (error: unknown) => error instanceof IntegrationError && error.code === 'IMAGE_DISABLED');
  assert.throws(() => studyImageConfig({ ...env, AZURE_OPENAI_IMAGE_API_KEY: '' }), (error: unknown) => error instanceof IntegrationError && error.code === 'IMAGE_CONFIGURATION');
  assert.throws(() => studyImageConfig({ ...env, AZURE_OPENAI_IMAGE_ENDPOINT: 'https://untrusted.example' }));
  assert.equal(studyImageConfig(env).baseUrl, 'https://image-fixture.openai.azure.com/openai/v1');
});

test('generation sends one bounded request and validates returned image', async () => {
  const png = await sharp({ create: { width: 32, height: 32, channels: 4, background: '#558833' } }).png().toBuffer();
  let calls = 0;
  const provider = new StudyImageProvider({ ...studyImageConfig(env), fetch: async (url, init) => {
    calls++;
    assert.equal(url, 'https://image-fixture.openai.azure.com/openai/v1/images/generations?api-version=preview');
    assert.equal(new Headers(init?.headers).get('api-key'), 'fixture-secret');
    assert.equal(init?.redirect, 'error');
    const body = JSON.parse(init?.body as string);
    assert.equal(body.model, 'gpt-image-2'); assert.equal(body.n, 1);
    assert.equal(body.output_format, 'png'); assert.equal(body.prompt, 'A tree');
    assert.match(body.safety_identifier, /^[a-f0-9]{64}$/);
    return Response.json({ data: [{ b64_json: png.toString('base64') }], usage: { input_tokens: 20, output_tokens: 30 } }, { headers: { 'apim-request-id': 'fixture-id' } });
  } });
  const image = await provider.generate({ prompt: 'A tree', actorId: 'user-1' });
  assert.equal(image.width, 32); assert.equal(image.height, 32); assert.equal(image.requestId, 'fixture-id');
  assert.deepEqual(image.usage, { inputTokens: 20, outputTokens: 30 });
  await assert.rejects(provider.generate({ prompt: '<script>bad</script>', actorId: 'user-1' }));
  assert.equal(calls, 1);
});

test('editing checks image bytes before transport and sends multipart data', async () => {
  const png = await sharp({ create: { width: 32, height: 32, channels: 4, background: '#558833' } }).png().toBuffer();
  let calls = 0;
  const provider = new StudyImageProvider({ ...studyImageConfig(env), fetch: async (url, init) => {
    calls++;
    assert.equal(url, 'https://image-fixture.openai.azure.com/openai/v1/images/edits?api-version=preview');
    assert.ok(init?.body instanceof FormData);
    assert.equal(init.body.get('model'), 'gpt-image-2');
    assert.equal(init.body.get('prompt'), 'Add a blue sky');
    assert.equal(new Headers(init.headers).has('content-type'), false);
    return Response.json({ data: [{ b64_json: png.toString('base64') }] });
  } });
  await assert.rejects(provider.edit({ prompt: 'Edit', actorId: 'user-1', image: Buffer.from('bad'), mimeType: 'image/png' }));
  assert.equal(calls, 0);
  const image = await provider.edit({ prompt: 'Add a blue sky', actorId: 'user-1', image: png, mimeType: 'image/png' });
  assert.equal(image.mimeType, 'image/png'); assert.equal(calls, 1);
});

test('provider errors are sanitized, rate limits retain retry timing, and malformed output is rejected', async () => {
  const config = studyImageConfig(env);
  const request = { prompt: 'A tree', actorId: 'user-1' };
  const limited = new StudyImageProvider({ ...config, fetch: async () => new Response('private body', { status: 429, headers: { 'retry-after': '31' } }) });
  await assert.rejects(limited.generate(request), (error: unknown) => error instanceof IntegrationError && error.code === 'IMAGE_RATE_LIMITED' && error.retryAfterSeconds === 31 && !error.message.includes('private'));
  for (const payload of [{ data: [] }, { data: [{ b64_json: 'YWJj' }] }, { data: [{ b64_json: 'not-base64!' }] }]) {
    const provider = new StudyImageProvider({ ...config, fetch: async () => Response.json(payload) });
    await assert.rejects(provider.generate(request), (error: unknown) => error instanceof IntegrationError && error.code === 'INVALID_IMAGE_RESPONSE');
  }
});
