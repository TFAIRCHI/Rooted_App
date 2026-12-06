import { z } from 'zod';
import { demand } from '../api/errors.js';
import { OpenAITranscriptionAdapter } from '../integrations/transcription.js';
import { conversationSpeechEndpoint, transcribeConversationSpeech } from '../integrations/cowriter-speech.js';

export const audioSourceInput = z.strictObject({
  id: z.uuid(), name: z.string().trim().min(1).max(160), bytes: z.base64().min(4).max(4_000_000), rightsConfirmed: z.literal(true).optional(),
  videoAudio: z.literal(true).optional(),
});
export type AudioSource = {
  kind: 'audio'; name: string; state: 'processing' | 'ready' | 'failed'; startedAt: string;
  durationSeconds: number; excerpts: { location: string; text: string }[]; partial: boolean;
  videoAudio?: true;
  authorization?: 'contributor_attachment';
};
export function audioStatus(source: AudioSource) {
  if (source.state === 'processing' && Date.now() - Date.parse(source.startedAt) > 75_000) return 'unavailable';
  return source.state === 'failed' ? 'unavailable' : source.state;
}

// Only the fixed PCM layout is accepted. No parser, compressed stream, metadata
// chunks, or uploaded filename is forwarded to the provider.
export function inspectPcmWav(bytes: Buffer) {
  const valid = bytes.length > 44 && bytes.length <= 2_880_044 && bytes.length % 2 === 0
    && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.readUInt32LE(4) === bytes.length - 8
    && bytes.toString('ascii', 8, 16) === 'WAVEfmt ' && bytes.readUInt32LE(16) === 16
    && bytes.readUInt16LE(20) === 1 && bytes.readUInt16LE(22) === 1
    && bytes.readUInt32LE(24) === 16000 && bytes.readUInt32LE(28) === 32000
    && bytes.readUInt16LE(32) === 2 && bytes.readUInt16LE(34) === 16
    && bytes.toString('ascii', 36, 40) === 'data' && bytes.readUInt32LE(40) === bytes.length - 44;
  demand(valid, 422, 'unsupported_audio', 'Use a mono 16 kHz, 16-bit PCM WAV clip up to 90 seconds, or attach authorized notes.');
  return (bytes.length - 44) / 32000;
}

export type ConversationTranscriber = (bytes: Buffer, duration: number, sourceId: string) => Promise<{
  normalizedText: string; cues?: { startMs: number; endMs: number; text: string }[];
}>;
export function conversationTranscriber(): ConversationTranscriber | undefined {
  if (process.env.EXTERNAL_SERVICES_ENABLED !== 'true' || process.env.STUDY_COWRITER_V2_AUDIO_ENABLED !== 'true') return undefined;
  const endpoint = process.env.AZURE_SPEECH_ENDPOINT;
  if (process.env.STUDY_COWRITER_V2_AUDIO_PROVIDER === 'azure-speech' && endpoint && conversationSpeechEndpoint.test(endpoint)) {
    return (bytes, duration) => transcribeConversationSpeech(bytes, duration, endpoint);
  }
  const { OPENAI_API_KEY: apiKey, OPENAI_TRANSCRIPTION_MODEL: model } = process.env;
  if (process.env.STUDY_COWRITER_V2_AUDIO_PROVIDER === 'azure-speech' || !apiKey || !model) return undefined;
  const adapter = new OpenAITranscriptionAdapter({ apiKey, model, timeoutMs: 55_000 });
  return (bytes, durationSeconds, sourceRevisionId) => adapter.transcribe({
    bytes, durationSeconds, sourceRevisionId, reservedSeconds: Math.ceil(durationSeconds),
    filename: 'authorized-sermon-clip.wav', explicitAction: true, rightsConfirmed: true, scanPassed: true,
  });
}
