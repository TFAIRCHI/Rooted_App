import type { SourceInput, VisualAnchor } from "../../backend/contracts/cowriter-v2";

const textLimit = 30_000;
const maxBytes = 10 * 1024 * 1024;
// eslint-disable-next-line no-control-regex -- Extracted text must exclude binary and control characters.
const tidy = (text: string) => text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ").trim();
const decode = (bytes: Uint8Array) => new TextDecoder("utf-8", { fatal: true }).decode(bytes);

async function officeText(bytes: ArrayBuffer, kind: "docx" | "pptx") {
  // Inspect the central directory and inflate only the specific XML documents.
  const view = new DataView(bytes);
  const u16 = (offset: number) => view.getUint16(offset, true);
  const u32 = (offset: number) => view.getUint32(offset, true);
  let end = bytes.byteLength - 22;
  for (; end >= Math.max(0, bytes.byteLength - 65557); end--) {
    if (u32(end) === 0x06054b50 && end + 22 + u16(end + 20) === bytes.byteLength) break;
  }
  if (end < Math.max(0, bytes.byteLength - 65557) || u16(end + 4) || u16(end + 6)) throw new Error("The Office file is not a supported archive.");
  const count = u16(end + 10);
  const start = u32(end + 16);
  if (!count || count > 500 || start + u32(end + 12) !== end || u16(end + 8) !== count) throw new Error("The Office archive is too complex.");
  const entries: { path: string; compressed: number; size: number; method: number; local: number }[] = [];
  const names = new Set<string>();
  let position = start;
  for (let index = 0; index < count; index++) {
    if (position + 46 > end || u32(position) !== 0x02014b50) throw new Error("The Office archive is incomplete.");
    const length = u16(position + 28);
    const next = position + 46 + length + u16(position + 30) + u16(position + 32);
    if (next > end) throw new Error("The Office archive is incomplete.");
    const path = decode(new Uint8Array(bytes, position + 46, length));
    if (names.has(path) || u16(position + 8) & 1 || /(?:vbaProject|\.bin$)/i.test(path)) throw new Error("Encrypted, duplicate or macro-enabled Office files are unsupported.");
    names.add(path);
    if (kind === "docx" ? path === "word/document.xml" : /^ppt\/slides\/slide[1-9]\d{0,3}\.xml$/.test(path)) {
      entries.push({ path, compressed: u32(position + 20), size: u32(position + 24), method: u16(position + 10), local: u32(position + 42) });
    }
    position = next;
  }
  if (position !== end || !names.has("[Content_Types].xml") || !entries.length) throw new Error("This file does not contain supported Office text.");
  const excerpts: SourceInput["excerpts"] = [];
  let partial = kind === "pptx";
  for (const item of entries.sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true })).slice(0, 30)) {
    const { local, compressed, size, method } = item;
    if (size > 750_000 || local + 30 > start || u32(local) !== 0x04034b50 || u16(local + 8) !== method) throw new Error("An Office document part exceeds the extraction limit.");
    const offset = local + 30 + u16(local + 26) + u16(local + 28);
    if (offset + compressed > start || (method !== 0 && method !== 8)) throw new Error("An Office document part is invalid.");
    const part = new Blob([new Uint8Array(bytes, offset, compressed)]);
    const reader = (method === 0 ? part.stream() : part.stream().pipeThrough(new DecompressionStream("deflate-raw"))).getReader();
    const output = new Uint8Array(size);
    let used = 0;
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value.length + used > size) throw new Error("An Office document part expanded beyond its declared limit.");
        output.set(value, used);
        used += value.length;
      }
    } finally { await reader.cancel(); }
    if (used !== size) throw new Error("An Office document part is incomplete.");
    const xml = decode(output);
    if (/<!(?:DOCTYPE|ENTITY)/i.test(xml)) throw new Error("This Office document contains unsupported XML declarations.");
    const document = new DOMParser().parseFromString(xml, "application/xml");
    if (document.querySelector("parsererror")) throw new Error("An Office document part could not be read.");
    const namespace = kind === "docx" ? "http://schemas.openxmlformats.org/wordprocessingml/2006/main" : "http://schemas.openxmlformats.org/drawingml/2006/main";
    const text = [...document.getElementsByTagNameNS(namespace, "p")].map(paragraph =>
      [...paragraph.getElementsByTagNameNS(namespace, "t")].map(node => node.textContent).join("")).join("\n");
    if (text.trim()) excerpts.push({ location: kind === "docx" ? "Document body" : "Slide file " + /slide(\d+)/.exec(item.path)?.[1], text });
  }
  partial ||= entries.length > 30;
  return { excerpts, partial };
}

type ImageDerivative = { bytes: string; anchor: VisualAnchor };
type ConversationFile = {
  text?: Omit<SourceInput, "id" | "rightsConfirmed">;
  images: ImageDerivative[];
  audio?: string;
  audioUnavailable?: boolean;
};

function thumbnail(width: number, height: number, maxSize = 768) {
  const ratio = Math.min(1, maxSize / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * ratio));
  canvas.height = Math.max(1, Math.round(height * ratio));
  return canvas;
}

async function videoAudio(file: File, duration: number, signal: AbortSignal) {
  if (duration > 90 || file.size > 8_000_000) return undefined;
  const decoder = new AudioContext();
  try {
    const track = await decoder.decodeAudioData(await file.arrayBuffer());
    signal.throwIfAborted();
    if (track.duration <= 0 || track.duration > 90 || Math.abs(track.duration - duration) > 1) return undefined;
    const samples = Math.ceil(track.duration * 16000);
    const resampler = new OfflineAudioContext(1, samples, 16000);
    const source = resampler.createBufferSource();
    source.buffer = track;
    source.connect(resampler.destination);
    source.start();
    const channel = (await resampler.startRendering()).getChannelData(0);
    signal.throwIfAborted();
    const wav = new Uint8Array(44 + samples * 2);
    const view = new DataView(wav.buffer);
    wav.set(new TextEncoder().encode("RIFF"), 0);
    view.setUint32(4, wav.length - 8, true);
    wav.set(new TextEncoder().encode("WAVEfmt "), 8);
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, 16000, true);
    view.setUint32(28, 32000, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    wav.set(new TextEncoder().encode("data"), 36);
    view.setUint32(40, samples * 2, true);
    for (let i = 0; i < samples; i++) view.setInt16(44 + i * 2, Math.max(-32768, Math.min(32767, Math.round(channel[i]! * 32768))), true);
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(new Blob([wav], { type: "audio/wav" }));
    });
  } catch {
    signal.throwIfAborted();
    return undefined;
  } finally {
    await decoder.close();
  }
}

export async function extractVideoFrames(file: File, signal: AbortSignal, includeAudio = false): Promise<ConversationFile> {
  if (!file.size || file.size > 25_000_000) throw new Error("Choose an MP4 or WebM clip up to 25 MB.");
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const mp4 = new TextDecoder().decode(header.slice(4, 8)) === "ftyp";
  const webm = header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3;
  if (!mp4 && !webm) throw new Error("This recording is not a supported MP4 or WebM clip.");
  const imageSignal = AbortSignal.any([signal, AbortSignal.timeout(14_000)]);
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  video.playsInline = true;
  const url = URL.createObjectURL(new Blob([file], { type: mp4 ? "video/mp4" : "video/webm" }));
  function wait(event: "loadeddata" | "seeked") {
    return new Promise<void>((resolve, reject) => {
      imageSignal.throwIfAborted();
      function settle(error?: Error) {
        video.removeEventListener(event, ready);
        video.removeEventListener("error", fail);
        imageSignal.removeEventListener("abort", fail);
        if (error) reject(error);
        else resolve();
      }
      const ready = () => settle();
      const fail = () => settle(new Error("The browser could not read frames from this clip. Try a short MP4 or attach authorized notes."));
      video.addEventListener(event, ready, { once: true });
      video.addEventListener("error", fail, { once: true });
      imageSignal.addEventListener("abort", fail, { once: true });
    });
  }
  try {
    const loaded = wait("loadeddata");
    video.src = url;
    await loaded;
    if (!video.videoWidth || video.videoWidth * video.videoHeight > 9_000_000) throw new Error("Use a clip up to 9 megapixels.");
    if (webm && video.duration === Infinity) {
      // Some locally recorded WebM files omit duration metadata. Let the browser
      // discover the end within the same extraction deadline.
      const seek = wait("seeked");
      video.currentTime = 181;
      await seek;
    }
    if (!Number.isFinite(video.duration) || video.duration <= 0 || video.duration > 180) {
      throw new Error("Use a clip under three minutes with a readable duration.");
    }
    const storyboard = video.duration >= 8;
    const sampleGroups = storyboard ? [[0.08, 0.25, 0.42], [0.58, 0.75, 0.92]] : [[0.25], [0.75]];
    const frame = thumbnail(video.videoWidth, video.videoHeight, storyboard ? 420 : 768);
    const canvas = document.createElement("canvas");
    const labelHeight = storyboard ? 20 : 0;
    canvas.width = frame.width;
    const rowHeight = frame.height + labelHeight;
    canvas.height = rowHeight * (storyboard ? 3 : 1);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot capture the video frames.");
    const images: ImageDerivative[] = [];
    for (const group of sampleGroups) {
      const timestamps: number[] = [];
      for (const [index, fraction] of group.entries()) {
        const sought = wait("seeked");
        video.currentTime = video.duration * fraction;
        await sought;
        const atMs = Math.round(video.currentTime * 1000);
        timestamps.push(atMs);
        const top = rowHeight * index;
        context.drawImage(video, 0, top, frame.width, frame.height);
        if (storyboard) {
          context.fillStyle = "#171717";
          context.fillRect(0, top + frame.height, frame.width, labelHeight);
          context.fillStyle = "white";
          context.font = "bold 15px sans-serif";
          context.fillText(`${(atMs / 1000).toFixed(1)}s`, 6, top + frame.height + 15);
        }
      }
      const [first, second, third] = timestamps;
      images.push({ bytes: canvas.toDataURL("image/jpeg", 0.86).split(",")[1]!,
        anchor: { kind: "video_frame", atMs: first!,
          ...(second !== undefined && third !== undefined ? { sampleTimesMs: [first!, second, third] } : {}) } });
    }
    if (!includeAudio) return { images };
    const audio = await videoAudio(file, video.duration, signal);
    return { images, audio, audioUnavailable: !audio };
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

export async function extractConversationFile(file: File, includeScans = false, signal?: AbortSignal, ocr = false): Promise<ConversationFile> {
  if (!file.size || file.size > maxBytes) throw new Error("Choose a nonempty file up to 10 MB.");
  const extension = file.name.split(".").at(-1)?.toLowerCase();
  const bytes = await file.arrayBuffer();
  let kind: SourceInput["kind"];
  let excerpts: SourceInput["excerpts"];
  let partial = false;
  const images: ImageDerivative[] = [];
  if (extension === "pdf") {
    kind = extension;
    if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") throw new Error("The file does not have a PDF header.");
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    const loading = pdf.getDocument({ data: bytes, useSystemFonts: false });
    const timeLimit = window.setTimeout(() => { void loading.destroy().catch(() => undefined); }, 12_000);
    const abort = () => { void loading.destroy().catch(() => undefined); };
    signal?.addEventListener("abort", abort, { once: true });
    excerpts = [];
    try {
      const document = await loading.promise;
      partial = document.numPages > 20;
      for (let page = 1; page <= Math.min(20, document.numPages); page++) {
        signal?.throwIfAborted();
        const pdfPage = await document.getPage(page);
        const content = await pdfPage.getTextContent();
        const text = content.items.map(item => "str" in item ? item.str : "").join(" ");
        if (text.trim()) excerpts.push({ location: `Page ${page}`, text });
        else {
          partial = true;
          if (includeScans && images.length < (ocr ? 4 : 2)) {
            const size = pdfPage.getViewport({ scale: 1 });
            const canvas = thumbnail(size.width, size.height, ocr ? 1400 : 768);
            const viewport = pdfPage.getViewport({ scale: canvas.width / size.width });
            await pdfPage.render({ canvas, viewport }).promise;
            images.push({ bytes: canvas.toDataURL("image/jpeg", 0.86).split(",")[1]!, anchor: { kind: "scanned_page", page } });
          }
        }
      }
    } finally {
      window.clearTimeout(timeLimit);
      signal?.removeEventListener("abort", abort);
      await loading.destroy().catch(() => undefined);
    }
  } else if (extension === "docx" || extension === "pptx") {
    kind = extension;
    ({ excerpts, partial } = await officeText(bytes, kind));
  } else if (extension === "md" || extension === "txt") {
    kind = extension === "md" ? "markdown" : "text";
    if (bytes.byteLength > 120_000) throw new Error("Use a text file up to 120 KB.");
    const lines = decode(new Uint8Array(bytes)).split(/\r?\n/);
    excerpts = [];
    for (let offset = 0; offset < Math.min(lines.length, 1200); offset += 40) {
      const end = Math.min(lines.length, offset + 40);
      excerpts.push({ location: `Lines ${offset + 1}–${end}`, text: lines.slice(offset, end).join("\n") });
    }
    partial = lines.length > 1200;
  } else throw new Error("Choose text, Markdown, Word, PDF, or PowerPoint. For scans or recordings, attach authorized notes.");
  let remaining = textLimit;
  const bounded = excerpts.flatMap(part => {
    const text = tidy(part.text);
    const limit = Math.min(remaining, 6000);
    const excerpt = text.slice(0, limit).trim();
    remaining -= excerpt.length;
    partial ||= text.length > limit;
    return excerpt ? [{ location: part.location, text: excerpt }] : [];
  });
  if (!bounded.length && !images.length) throw new Error("No selectable text was found. Attach an authorized text version or notes.");
  return { images, ...(bounded.length ? { text: { name: file.name.slice(0, 160), kind, excerpts: bounded, partial } } : {}) };
}
