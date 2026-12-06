import { DefaultAzureCredential, ManagedIdentityCredential } from '@azure/identity';
import { z } from 'zod';
import { hasDisallowedControls, IntegrationError } from './errors.js';
import { providerJson, type Fetch } from './http.js';

const endpointPattern = /^https:\/\/[a-z0-9-]+\.cognitiveservices\.azure\.com\/?$/;
const response = z.object({
  modelVersion: z.string().regex(/^[\w.-]{1,40}$/),
  readResult: z.object({ blocks: z.array(z.object({
    lines: z.array(z.object({ text: z.string().trim().min(1).max(1400).refine(text => !hasDisallowedControls(text)),
      words: z.array(z.object({ confidence: z.number().min(0).max(1) })).max(300).optional() })).max(150),
  })).max(35) }),
});
export function conversationOcrEndpoint() {
  const endpoint = process.env.AZURE_COWRITER_OCR_ENDPOINT;
  if (process.env.EXTERNAL_SERVICES_ENABLED === 'true' && process.env.STUDY_COWRITER_V2_OCR_ENABLED === 'true' && endpoint && endpointPattern.test(endpoint)) return endpoint;
}
export async function readScannedPage(jpeg: Buffer, endpoint: string, options: { fetch?: Fetch; token?: string } = {}) {
  if (!endpointPattern.test(endpoint)) throw new IntegrationError('OCR_ENDPOINT', 'An approved Azure Vision resource is required.', 503);
  const credential = process.env.NODE_ENV === 'production' ? new ManagedIdentityCredential() : new DefaultAzureCredential();
  const token = options.token ?? (await credential.getToken('https://cognitiveservices.azure.com/.default', { abortSignal: AbortSignal.timeout(8000) })).token;
  const result = response.safeParse(await providerJson(options.fetch ?? fetch,
    endpoint.replace(/\/$/, '') + '/computervision/imageanalysis:analyze?features=read&api-version=2024-02-01',
    { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream' },
      body: new Uint8Array(jpeg), signal: AbortSignal.timeout(13_000) }, true));
  if (!result.success) throw new IntegrationError('OCR_OUTPUT', 'The page could not be read reliably.', 502);
  const lines = result.data.readResult.blocks.flatMap(block => block.lines);
  const readable = lines.filter(line => !line.words?.some(word => word.confidence < 0.6));
  const text = readable.map(line => line.text).join('\n');
  if (!text) throw new IntegrationError('OCR_EMPTY', 'There was no readable text on this page.', 502);
  return { model: result.data.modelVersion, text: text.slice(0, 6000), partial: readable.length !== lines.length || text.length > 6000 };
}
