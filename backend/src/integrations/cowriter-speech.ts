import { DefaultAzureCredential, ManagedIdentityCredential } from '@azure/identity';
import { z } from 'zod';
import { hasDisallowedControls, IntegrationError } from './errors.js';
import { providerJson, type Fetch } from './http.js';

export const speechApiVersion = '2025-10-15';
const phrase = z.object({ text: z.string().trim().min(1).max(3000).refine(value => !hasDisallowedControls(value)),
  offsetMilliseconds: z.number().int().nonnegative(), durationMilliseconds: z.number().int().positive() });
const transcription = z.object({ phrases: z.array(phrase).min(1).max(160) });
export const conversationSpeechEndpoint = /^https:\/\/[a-z0-9-]+\.cognitiveservices\.azure\.com\/?$/;

export async function transcribeConversationSpeech(bytes: Buffer, durationSeconds: number, endpoint: string,
  options: { apiKey?: string; fetch?: Fetch } = {}) {
  if (!conversationSpeechEndpoint.test(endpoint)) throw new IntegrationError('SPEECH_ENDPOINT', 'An approved Azure Speech resource is required.', 503);
  const body = new FormData();
  body.set('audio', new Blob([new Uint8Array(bytes)], { type: 'audio/wav' }), 'authorized-clip.wav');
  body.set('definition', JSON.stringify({ locales: ['en-US'] }));
  let headers: HeadersInit;
  if (options.apiKey) {
    headers = { 'Ocp-Apim-Subscription-Key': options.apiKey };
  } else {
    const credential = process.env.NODE_ENV === 'production' ? new ManagedIdentityCredential() : new DefaultAzureCredential();
    const token = await credential.getToken('https://cognitiveservices.azure.com/.default', { abortSignal: AbortSignal.timeout(8_000) });
    headers = { Authorization: `Bearer ${token.token}` };
  }
  const parsed = transcription.safeParse(await providerJson(options.fetch ?? fetch,
    endpoint.replace(/\/$/, '') + '/speechtotext/transcriptions:transcribe?api-version=' + speechApiVersion,
    { method: 'POST', headers, body, signal: AbortSignal.timeout(50_000) }, true));
  if (!parsed.success) throw new IntegrationError('SPEECH_OUTPUT', 'No readable speech was found in this clip.', 502);
  const cues = parsed.data.phrases.map(item => ({
    startMs: item.offsetMilliseconds, endMs: item.offsetMilliseconds + item.durationMilliseconds, text: item.text,
  })).filter(item => item.endMs <= Math.ceil(durationSeconds * 1000) + 100).sort((a, b) => a.startMs - b.startMs);
  if (!cues.length) throw new IntegrationError('SPEECH_OUTPUT', 'No in-range transcript evidence was found.', 502);
  return { normalizedText: cues.map(item => item.text).join('\n'), cues };
}
