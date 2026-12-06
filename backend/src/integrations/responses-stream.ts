import { sseData } from '../../contracts/sse.js';
import { IntegrationError } from './errors.js';
import { object, retryAfter } from './http.js';

export async function collectResponsesStream(response: Response, onText: (text: string) => void | Promise<void>) {
  if (!response.ok) {
    await response.body?.cancel();
    const transient = [429, 502, 503, 504].includes(response.status);
    throw new IntegrationError(transient ? 'AI_TRANSIENT_HTTP' : 'AI_STREAM_UNAVAILABLE', 'Streaming provider request failed',
      response.status, retryAfter(response.headers.get('retry-after')));
  }
  if (!response.headers.get('content-type')?.includes('text/event-stream')) return object(await response.json());
  if (!response.body) throw new IntegrationError('AI_STREAM_UNAVAILABLE', 'The provider returned an empty stream', 502);
  for await (const value of sseData(response.body, 1_500_000)) {
    if (value === '[DONE]') break;
    const event = object(JSON.parse(value));
    if (event.type === 'response.output_text.delta' && typeof event.delta === 'string') await onText(event.delta);
    if (event.type === 'response.completed' || event.type === 'response.incomplete' || event.type === 'response.failed') return object(event.response);
    if (event.type === 'error' || event.type === 'response.refusal.delta') break;
  }
  throw new IntegrationError('AI_STREAM_INTERRUPTED', 'The provider did not finish the response', 502);
}
