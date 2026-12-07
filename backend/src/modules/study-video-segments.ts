import type { PoolClient } from 'pg';
import type { z } from 'zod';
import { contentPayloadSchema } from '../../contracts/payloads.js';
import { ApiError, demand } from '../api/errors.js';
import { studyVideoSource } from './video-sources.js';
import { videoUseAuthorized, videoUseSetupMessage } from './video-use-policy.js';

type Content = z.infer<typeof contentPayloadSchema>;
type Block = NonNullable<Content['blocks']>[number];

export function videoPublicationEnabled() {
  return process.env.STUDY_VIDEO_PUBLISH_ENABLED === 'true';
}

function sameReviewedMaterial(current: Block, previous: Block | undefined) {
  if (!current.video || !previous?.video) return false;
  const material = (block: Block) => {
    const video = block.video!;
    return [block.title, block.text, video.sourceId, video.videoId, video.startSeconds, video.endSeconds,
      video.candidateId, video.summary, video.rationale, video.scriptureReferences, video.contextFlags];
  };
  return JSON.stringify(material(current)) === JSON.stringify(material(previous));
}

async function eligibleSource(client: PoolClient, churchId: string, studyId: string, block: Block) {
  const video = block.video!;
  const source = await studyVideoSource(client, churchId, studyId, video.sourceId).catch(error => {
    if (error instanceof ApiError && error.statusCode === 404) return null;
    throw error;
  });
  return source?.playbackAvailable && source.videoId === video.videoId && source.durationSeconds !== null &&
    source.durationSeconds >= video.endSeconds && (video.durationSeconds === undefined || source.durationSeconds === video.durationSeconds)
    ? source : null;
}

export async function validateVideoRevision(
  client: PoolClient, churchId: string, studyId: string, payload: Content, previous: Content, reviewIds: string[] = [],
) {
  const clips = payload.blocks?.filter(block => block.video) ?? [];
  const reviewSet = new Set(reviewIds);
  demand(reviewIds.every(id => clips.some(block => block.id === id && block.video!.reviewStatus !== 'pending')),
    422, 'video_review_target_invalid', 'Review decisions must identify a Video Segment in this revision');
  const priorById = new Map(previous.blocks?.map(block => [block.id, block]));
  for (const block of clips) {
    const video = block.video!;
    const prior = priorById.get(block.id);
    const unchanged = sameReviewedMaterial(block, prior);
    const explicitReview = reviewSet.has(block.id);
    if (!unchanged || explicitReview && video.reviewStatus === 'approved') {
      const source = await eligibleSource(client, churchId, studyId, block);
      demand(source, 422, 'video_source_unavailable', 'Choose an embeddable YouTube source with a verified duration for this study');
      if (video.candidateId) {
        const candidate = source.analysis?.candidates.find(item => item.id === video.candidateId);
        // A custom range must go through review as a manually selected excerpt.
        if (candidate && candidate.startSeconds === video.startSeconds && candidate.endSeconds === video.endSeconds) {
          video.summary = candidate.summary;
          video.scriptureReferences = [...new Set([...candidate.spokenScriptureReferences, ...candidate.inferredScriptureReferences])];
          video.contextFlags = candidate.contextFlags;
        } else {
          delete video.candidateId;
          delete video.summary;
          delete video.rationale;
          delete video.scriptureReferences;
          delete video.contextFlags;
        }
      }
    }
    if (!explicitReview && (!unchanged || video.reviewStatus !== prior?.video?.reviewStatus)) video.reviewStatus = 'pending';
    // Keep expiring provider metadata out of immutable revisions.
    delete video.durationSeconds;
  }
}

export async function videoPublicationIssue(client: PoolClient, churchId: string, studyId: string, payload: unknown) {
  const blocks = (payload as Partial<Content> | null)?.blocks;
  if (!blocks?.some(block => block.type === 'video_segment')) return null;
  const parsed = contentPayloadSchema.safeParse(payload);
  if (!parsed.success) return 'Correct the invalid Video Segment before approval.';
  if (!videoPublicationEnabled()) return 'Publishing studies with YouTube segments is unavailable in this environment.';
  if (parsed.data.blocks?.some(block=>block.video&&block.video.reviewStatus!=='approved')) return 'Review each Video Segment or remove it before approving this study.';
  if (!await videoUseAuthorized(client,churchId,'publication',true)) return videoUseSetupMessage('publication');
  for (const block of parsed.data.blocks ?? []) {
    if (!block.video) continue;
    if (!await eligibleSource(client, churchId, studyId, block)) return 'Refresh or replace the unavailable YouTube source before publishing this study.';
  }
  return null;
}

type PlaybackSource = { id:string; study_id:string; video_id:string; duration_seconds:number };

export async function memberPlaybackSources(client: PoolClient, churchId: string, payloads: Content[]) {
  const ids = [...new Set(payloads.flatMap(payload => payload.blocks?.flatMap(block => block.video ? [block.video.sourceId] : []) ?? []))];
  if (!videoPublicationEnabled() || !ids.length || !await videoUseAuthorized(client,churchId,'publication')) return new Map<string, PlaybackSource>();
  const result = await client.query<PlaybackSource>(`SELECT id,study_id,video_id,duration_seconds FROM study_video_sources
    WHERE church_id=$1 AND id=ANY($2::uuid[]) AND removed_at IS NULL AND playback_available
    AND duration_seconds IS NOT NULL AND metadata_checked_at>now()-interval '14 days'`,[churchId,ids]);
  return new Map(result.rows.map(source=>[source.id,source]));
}

export function memberVideoPayload(payload: Content, studyId: string, sources: Map<string, PlaybackSource>) {
  if (!payload.blocks?.some(block => block.type === 'video_segment')) return payload;
  return {
    ...payload,
    blocks: payload.blocks.map(({video, ...block}) => {
      const source=video?sources.get(video.sourceId):undefined;
      if (!video || video.reviewStatus !== 'approved' || source?.study_id !== studyId ||
        source.video_id !== video.videoId || source.duration_seconds < video.endSeconds) return block;
      return {...block, video: { videoId: video.videoId, startSeconds: video.startSeconds, endSeconds: video.endSeconds }};
    }),
  };
}
