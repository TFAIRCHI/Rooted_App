import sharp from 'sharp';
import { z } from 'zod';
import { visualAnchor, type VisualAnchor } from '../../contracts/cowriter-v2.js';
import { ApiError, demand } from '../api/errors.js';
import { hash } from './revisions.js';

const importLimit = 3_000_000;
const formats = new Set(['jpeg', 'png', 'webp']);
export const visionEnabled = () => process.env.STUDY_COWRITER_V2_VISION_ENABLED === 'true';
export const visualDerivativesEnabled = () => visionEnabled() && process.env.STUDY_COWRITER_V2_VISUAL_DERIVATIVES === 'true';

export const imageSourceInput = z.strictObject({
  id: z.uuid(),
  name: z.string().trim().min(1).max(160),
  bytes: z.base64().min(4).max(4_000_000),
  rightsConfirmed: z.literal(true).optional(),
  anchor: visualAnchor.optional(),
});
export type ImageSource = {
  kind: 'image'; name: string; expiry: string; version: string;
  jpeg?: string; width: number; height: number;
  anchor?: VisualAnchor;
  ocr?: { status: 'processing' | 'failed'; startedAt: string } | { status: 'ready'; text: string; partial: boolean; model: string };
};
export function imageAvailable(source: ImageSource) {
  return Boolean(visionEnabled() && (!source.anchor || visualDerivativesEnabled()) && source.jpeg && Date.parse(source.expiry) > Date.now());
}
export function visualLocation(source: ImageSource) {
  if (source.anchor?.kind === 'scanned_page') return `Scanned page ${source.anchor.page} – ${source.ocr?.status === 'ready' ? 'OCR text' : 'visual reading'}`;
  if (source.anchor?.kind === 'video_frame') {
    const times = (source.anchor.sampleTimesMs ?? [source.anchor.atMs]).map(ms => (ms / 1000).toFixed(1));
    return `Contributor-supplied video frame${times.length > 1 ? ' samples' : ''} at ${times.join(', ')} seconds – visual only`;
  }
  return 'Submitted image';
}
export function imageStatus(source: ImageSource) {
  if (!imageAvailable(source)) return 'unavailable';
  if (source.ocr?.status === 'processing' && Date.now() - Date.parse(source.ocr.startedAt) <= 30_000) return 'processing';
  return source.ocr?.status === 'ready' ? (source.ocr.partial ? 'partial' : 'ready') : source.ocr ? 'partial' : 'ready';
}
export async function normalizeImage(input: z.infer<typeof imageSourceInput>, readScan = false): Promise<ImageSource> {
  demand(visionEnabled(), 404, 'vision_unavailable', 'Image understanding is unavailable.');
  demand(!input.anchor || visualDerivativesEnabled(), 404, 'visual_derivative_unavailable', 'Scanned pages and video frames are unavailable.');
  const bytes = Buffer.from(input.bytes, 'base64');
  demand(bytes.length > 0 && bytes.length <= importLimit, 422, 'image_size', 'Choose an image up to 3 MB.');
  const png = bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp = bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
  demand(png || jpeg || webp, 422, 'image_type', 'Choose a JPEG, PNG or WebP image.');
  try {
    const pipeline = sharp(bytes, { limitInputPixels: 12_000_000, failOn: 'warning' }).timeout({ seconds: 5 });
    const meta = await pipeline.metadata();
    demand(meta.format && formats.has(meta.format) && (meta.pages ?? 1) === 1 && meta.width <= 6000 && meta.height <= 6000,
      422, 'image_type', 'Choose a single JPEG, PNG or WebP image within the image limits.');
    const size = readScan ? 1400 : 768;
    const { data, info } = await pipeline.autoOrient().resize(size, size, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' }).jpeg({ quality: 76 }).toBuffer({ resolveWithObject: true });
    demand(data.length <= 250_000, 422, 'image_size', 'Choose a smaller or simpler image.');
    const preview = data.toString('base64');
    return { kind: 'image', name: input.name, expiry: new Date(Date.now() + 24 * 3600_000).toISOString(),
      version: hash(JSON.stringify([preview, input.anchor])), jpeg: preview, width: info.width, height: info.height, anchor: input.anchor };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(422, 'image_invalid', 'This image could not be read within the safety limits.');
  }
}
