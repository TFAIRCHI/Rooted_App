import type { PoolClient } from 'pg';
import { z } from 'zod';
import { ApiError, demand } from '../api/errors.js';
import type { Membership } from '../infrastructure/database.js';
import { canonical, hash } from './revisions.js';
import { getVideoSource, videoSourcesEnabled } from './video-sources.js';
import { videoUseAuthorized } from './video-use-policy.js';

export const nativeSourceInput = z.strictObject({
  kind: z.enum(['sermon', 'youtube']),
  nativeId: z.uuid(),
  rightsConfirmed: z.literal(true).optional(),
});
export type NativeSource = z.infer<typeof nativeSourceInput>;
export type NativeVersion = { source: NativeSource; version: string };
export type ConversationClip = { sourceId: string; candidateId: string; videoId: string; title: string; summary: string; startSeconds: number; endSeconds: number };
export const nativeSourcesEnabled = () => process.env.STUDY_COWRITER_V2_NATIVE_SOURCES === 'true';

export async function reviewedSermons(client: PoolClient, churchId: string, text?: string) {
  return (await client.query<{ id: string; name: string; date: string }>(`
    SELECT s.id,left(sermons.title,160) AS name,sermons.preached_date::text AS date
    FROM sources s JOIN provider_source_reviews r ON (r.church_id,r.source_id)=(s.church_id,s.id)
    JOIN sermons ON (sermons.church_id,sermons.id)=(s.church_id,s.sermon_id)
    WHERE s.church_id=$1 AND s.rights->'confirmed'='true'::jsonb
      AND ($2::text IS NULL OR to_tsvector('english',concat_ws(' ',sermons.title,left(s.payload->>'normalizedText',4000)))
        @@ websearch_to_tsquery('english',$2) OR strpos(lower(sermons.title),lower($2))>0)
    ORDER BY sermons.preached_date DESC,s.id LIMIT 40`, [churchId, text ?? null])).rows;
}

const reviewedPayload = z.object({ spans: z.array(z.object({
  id: z.string(), text: z.string(), startMs: z.number().int().nonnegative().nullable().optional(), endMs: z.number().int().nonnegative().nullable().optional(),
})) });
export async function resolveNativeSource(client: PoolClient, churchId: string, member: Membership, input: NativeSource) {
  demand(nativeSourcesEnabled(), 404, 'source_unavailable', 'This source is unavailable.');
  if (input.kind === 'sermon') {
    const row = (await client.query(`SELECT sermons.title,s.payload,s.rights, r.created_at AS reviewed_at
      FROM sources s JOIN provider_source_reviews r ON (r.church_id,r.source_id)=(s.church_id,s.id)
      JOIN sermons ON (sermons.church_id,sermons.id)=(s.church_id,s.sermon_id)
      WHERE s.church_id=$1 AND s.id=$2 AND s.rights->'confirmed'='true'::jsonb`, [churchId, input.nativeId])).rows[0];
    const payload = reviewedPayload.safeParse(row?.payload);
    demand(row && payload.success && payload.data.spans.length, 404, 'source_unavailable', 'This reviewed sermon is unavailable.');
    return {
      id: input.nativeId, kind: input.kind, name: String(row.title).slice(0, 160), status: 'ready' as const,
      version: hash(canonical({ payload: row.payload, rights: row.rights, checkedAt: row.reviewed_at })),
      excerpts: payload.data.spans.slice(0, 60).map(span => ({
        location: span.startMs != null && span.endMs != null ? `Reviewed transcript ${span.startMs / 1000}–${span.endMs / 1000}s` : `Reviewed transcript segment ${span.id}`,
        text: span.text.slice(0, 1500),
      })), clips: [] as ConversationClip[],
    };
  }
  demand(videoSourcesEnabled(), 404, 'source_unavailable', 'Video evidence is unavailable.');
  const video = await getVideoSource(client, churchId, member, input.nativeId);
  const analysis = video.analysis;
  const evidence = analysis?.provenance !== 'youtube_gemini' || await videoUseAuthorized(client, churchId, 'direct_analysis', true)
    ? analysis : null;
  const excerpts = evidence ? [
    { location: evidence.provenance === 'youtube_gemini' ? 'Authorized analysis summary' : 'Authorized transcript analysis summary', text: evidence.summary.slice(0, 1000) },
    ...evidence.candidates.slice(0, 3).map(candidate => ({
      location: `${candidate.startSeconds}–${candidate.endSeconds}s`, text: candidate.summary.slice(0, 800),
    })),
  ] : [];
  return {
    id: input.nativeId, kind: input.kind, name: video.title ?? 'YouTube video',
    status: evidence ? 'ready' as const : 'unavailable' as const, excerpts,
    version: hash(canonical({ videoId: video.videoId, evidence })),
    clips: evidence?.candidates.filter(candidate => candidate.contextComplete).slice(0, 5).map(candidate => ({
      sourceId: video.id, candidateId: candidate.id, videoId: video.videoId, title: candidate.title,
      summary: candidate.summary, startSeconds: candidate.startSeconds, endSeconds: candidate.endSeconds,
    })) ?? [],
  };
}

export async function storedNativeSource(client: PoolClient, churchId: string, member: Membership, source: NativeSource) {
  try { return await resolveNativeSource(client, churchId, member, source); }
  catch (error) {
    if (error instanceof ApiError && [403, 404].includes(error.statusCode)) return null;
    throw error;
  }
}
