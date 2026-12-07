import { z } from 'zod';
import { IntegrationError } from './errors.js';
import { providerJson, type Fetch } from './http.js';

const videoIdPattern = /^[A-Za-z0-9_-]{11}$/;
const youtubeHosts = new Set(['www.youtube.com', 'youtube.com', 'm.youtube.com']);

export function normalizeYoutubeUrl(value: string): string | null {
  let url: URL;
  try { url = new URL(value.trim()); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  const path = url.pathname.split('/');
  let id: string | null = null;
  if (url.hostname === 'youtu.be' && path.length === 2) id = path[1]!;
  if (youtubeHosts.has(url.hostname) && url.pathname === '/watch' && url.searchParams.getAll('v').length === 1) id = url.searchParams.get('v');
  if ((youtubeHosts.has(url.hostname) || url.hostname === 'www.youtube-nocookie.com') && path.length === 3 && path[1] === 'embed') id = path[2]!;
  if (youtubeHosts.has(url.hostname) && path.length === 3 && ['shorts','live'].includes(path[1]!)) id = path[2]!;
  return id && videoIdPattern.test(id) ? id : null;
}

export function youtubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${videoId}`;
}

export function extractYoutubeUrls(value: string): string[] {
  return [...new Set((value.match(/https:\/\/[^\s<>"']+/gi) ?? []).map(url => normalizeYoutubeUrl(url.replace(/[).,;!?\]}]+$/, ''))).filter((id): id is string => id !== null))].map(youtubeWatchUrl);
}

const responseSchema = z.object({items:z.array(z.object({
  id:z.string(),
  snippet:z.object({title:z.string().max(500),channelTitle:z.string().max(300),publishedAt:z.iso.datetime(),liveBroadcastContent:z.enum(['none','live','upcoming']),thumbnails:z.object({medium:z.object({url:z.string()}).optional(),default:z.object({url:z.string()}).optional()}).optional()}),
  contentDetails:z.object({duration:z.string(),regionRestriction:z.object({allowed:z.array(z.string()).optional(),blocked:z.array(z.string()).optional()}).optional(),contentRating:z.object({ytRating:z.string().optional()}).optional()}),
  status:z.object({embeddable:z.boolean(),privacyStatus:z.enum(['public','unlisted','private']),uploadStatus:z.string(),madeForKids:z.boolean().optional()}),
})).max(1)});

export interface VideoMetadata {
  title: string | null; channel: string | null; durationSeconds: number | null; thumbnailUrl: string | null; publishedAt: string | null;
  playbackAvailable: boolean; message: string | null; visibility?: 'public'|'unlisted'|null;
}

function youtubeDuration(value: string): number | null {
  const parts = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value);
  if (!parts) return null;
  const seconds = Number(parts[1] ?? 0)*86400 + Number(parts[2] ?? 0)*3600 + Number(parts[3] ?? 0)*60 + Number(parts[4] ?? 0);
  return Number.isSafeInteger(seconds) && seconds > 0 && seconds <= 2147483647 ? seconds : null;
}

export async function lookupYoutubeVideo(videoId: string, apiKey: string, fetcher: Fetch = globalThis.fetch): Promise<VideoMetadata> {
  if (!videoIdPattern.test(videoId)) throw new IntegrationError('invalid_youtube_id','Invalid YouTube video identifier',422);
  const params = new URLSearchParams({id:videoId,part:'snippet,contentDetails,status',fields:'items(id,snippet(title,channelTitle,publishedAt,liveBroadcastContent,thumbnails(medium/url,default/url)),contentDetails(duration,regionRestriction,contentRating/ytRating),status(embeddable,privacyStatus,uploadStatus,madeForKids))'});
  const result = responseSchema.safeParse(await providerJson(fetcher,`https://www.googleapis.com/youtube/v3/videos?${params}`,{headers:{'x-goog-api-key':apiKey},signal:AbortSignal.timeout(10_000)}));
  if (!result.success) throw new IntegrationError('youtube_invalid_response','YouTube returned unexpected video details',502);
  const video = result.data.items[0];
  if (!video || video.id !== videoId || video.status.privacyStatus === 'private') return {title:null,channel:null,durationSeconds:null,thumbnailUrl:null,publishedAt:null,playbackAvailable:false,message:'This video is private, removed, or unavailable to Rooted Together.'};
  const durationSeconds = youtubeDuration(video.contentDetails.duration);
  const messages = [
    [video.snippet.liveBroadcastContent !== 'none','Choose a completed recording after the livestream ends.'],
    [video.status.uploadStatus !== 'processed','YouTube has not finished processing this video.'],
    [!video.status.embeddable,'This video does not permit embedded playback. Choose another video.'],
    [Boolean(video.contentDetails.regionRestriction?.allowed || video.contentDetails.regionRestriction?.blocked?.length),'This video has geographic restrictions. Choose a video available to your whole study audience.'],
    [video.contentDetails.contentRating?.ytRating === 'ytAgeRestricted','This video is age restricted. Choose another video.'],
    [video.status.madeForKids === true,'This video is designated as made for kids and requires a separate privacy review before embedding.'],
    [!durationSeconds,'YouTube did not provide a verified playback duration.'],
  ] as const;
  const message = messages.find(([blocked]) => blocked)?.[1] ?? null;
  const thumbnail = video.snippet.thumbnails?.medium?.url ?? video.snippet.thumbnails?.default?.url ?? '';
  const thumbnailUrl = /^https:\/\/i\.ytimg\.com\/vi\/[A-Za-z0-9_-]{11}\/[A-Za-z0-9_.-]+$/.test(thumbnail) ? thumbnail : null;
  return {title:video.snippet.title,channel:video.snippet.channelTitle,durationSeconds,thumbnailUrl,publishedAt:video.snippet.publishedAt,playbackAvailable:!message,message,visibility:video.status.privacyStatus};
}
