import { readFile, writeFile } from 'node:fs/promises';
import { speechApiVersion, transcribeConversationSpeech } from '../src/integrations/cowriter-speech.js';
import { inspectPcmWav } from '../src/modules/cowriter-v2-audio.js';

if (process.env.ROOTED_COWRITER_LIVE_PROBE !== 'true') throw new Error('Use the approved synthetic probe configuration.');
const key = process.env.ROOTED_COWRITER_PROBE_KEY;
if (!key) throw new Error('Missing approved probe credential.');
const endpoint = 'https://rooted-ai-components.cognitiveservices.azure.com';
const video = process.env.ROOTED_COWRITER_VIDEO_AUDIO_PROBE === 'true';
const wav = await readFile(video ? '.local/cowriter-synthetic-video-audio.wav' : '.local/cowriter-synthetic-speech.wav');
const duration = inspectPcmWav(wav);
const report = `docs/cowriter-v2/evidence/live-azure-${video ? 'video-audio' : 'speech'}.json`;
await writeFile(report, '{"status":"started"}\n', { flag: 'wx' });
const started = performance.now();
let result;
try {
  const transcript = await transcribeConversationSpeech(wav, duration, endpoint, { apiKey: key });
  result = { status: 'success', transcript };
} catch (error) {
  result = { status: 'failure', code: (error as { code?: string }).code, message: (error as Error).message };
}
const evidence = { apiVersion: speechApiVersion, model: 'Azure AI Speech fast transcription (model ID not returned)',
  requests: 1, durationSeconds: duration, elapsedMs: Math.round(performance.now() - started), result };
await writeFile(report, JSON.stringify(evidence, null, 2) + '\n');
console.log(JSON.stringify(evidence));
