import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contentPayloadSchema, studyBlockSchema } from '../../contracts/payloads.js';
import { videoPreferences } from '../../src/modules/cowriter-video-evidence.js';
import { videoUseAuthorized, videoUsePolicyVersion, videoUseSettings } from '../../src/modules/video-use-policy.js';
import type { PoolClient } from 'pg';

const video = {
  sourceId: '10000000-0000-4000-8000-000000000001',
  videoId: 'abcdefghijk',
  startSeconds: 20,
  endSeconds: 70,
  durationSeconds: 90,
  reviewStatus: 'pending',
};
const block = { id: '10000000-0000-4000-8000-000000000002', type: 'video_segment', title: 'Teaching excerpt', text: '', video };

test('video blocks require a bounded whole-second range and a canonical YouTube ID', () => {
  assert.equal(studyBlockSchema.safeParse(block).success, true);
  for (const [name, value] of Object.entries({startSeconds: -1, endSeconds: 91, durationSeconds: 0, videoId: 'https://youtu.be/abcdefghijk'})) {
    assert.equal(studyBlockSchema.safeParse({...block, video: {...video, [name]: value}}).success, false, name);
  }
  for (const endSeconds of [20, 19, 25.5, Infinity]) {
    assert.equal(studyBlockSchema.safeParse({...block, video: {...video, endSeconds}}).success, false);
  }
  assert.equal(studyBlockSchema.safeParse({...block, type:'media'}).success, false);
  assert.equal(studyBlockSchema.safeParse({...block, video:undefined}).success, false);
});

test('existing studies need no video payload and keep their original block shape', () => {
  const legacy = {
    schemaVersion: 1, title:'Test', body:'Context', reflection:'Reflect', discussionQuestion:'Why?',
    application:'Apply', references:[], outboundPreview:'Preview',
    blocks:[{id:block.id, type:'media', title:'Image', text:'Attribution'}],
  };
  assert.deepEqual(contentPayloadSchema.parse(legacy), legacy);
});

test('an explicit placement request limits the number of clips in the study', () => {
  assert.equal(videoPreferences(['Place one relevant verified clip before reflection.']).maxClips, 1);
  assert.equal(videoPreferences(['Include two short teaching clips.', 'Insert exactly one video segment.']).maxClips, 1);
});

test('platform video approval covers both uses without tenant review records', async () => {
  const previous = process.env.STUDY_VIDEO_PLATFORM_APPROVAL;
  const client = {query: async () => ({rows: []})} as unknown as PoolClient;
  const unneededClient = {query: () => assert.fail('Platform approval must not look up a church decision')} as unknown as PoolClient;
  try {
    process.env.STUDY_VIDEO_PLATFORM_APPROVAL = 'earlier-policy';
    assert.equal(await videoUseAuthorized(client, video.sourceId, 'direct_analysis'), false);
    process.env.STUDY_VIDEO_PLATFORM_APPROVAL = videoUsePolicyVersion;
    assert.equal(await videoUseAuthorized(unneededClient, video.sourceId, 'direct_analysis', true), true);
    assert.equal(await videoUseAuthorized(unneededClient, block.id, 'publication'), true);
    assert.deepEqual(await videoUseSettings(unneededClient, block.id), {
      policyVersion: videoUsePolicyVersion, approvalScope: 'platform', decisions: [],
    });
  } finally {
    if (previous === undefined) delete process.env.STUDY_VIDEO_PLATFORM_APPROVAL;
    else process.env.STUDY_VIDEO_PLATFORM_APPROVAL = previous;
  }
});
