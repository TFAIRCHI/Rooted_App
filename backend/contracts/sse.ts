/** A bounded SSE decoder shared by the provider and browser transports. */
export async function* sseData(body: ReadableStream<Uint8Array>, maxBytes = 512_000): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let buffer = '';
  let bytes = 0;
  let complete = false;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) {
        complete = true;
        if (buffer.trim() || decoder.decode()) throw new Error('Incomplete event stream');
        break;
      }
      bytes += chunk.value.byteLength;
      if (bytes > maxBytes) throw new Error('Event stream exceeded its limit');
      buffer += decoder.decode(chunk.value, { stream: true });
      for (let boundary = /\r?\n\r?\n/.exec(buffer); boundary; boundary = /\r?\n\r?\n/.exec(buffer)) {
        const event = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        const data = event.split(/\r?\n/).filter(line => line.startsWith('data:'))
          .map(line => line.slice(5).replace(/^ /, '')).join('\n');
        if (data) yield data;
      }
    }
  } finally {
    if (!complete) await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
