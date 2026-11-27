import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { memberV2ConfigurationSchema, memberV2EventSchema, memberV2SessionReceiptSchema, memberV2GuestPracticeSchema, memberV2ProfileProjectionSchema } from '../../contracts/member-v2.js';
import { disabledMemberV2Configuration, effectiveMemberV2Availability, verifyMemberV2ConfigurationRevision, parseMemberV2DeploymentEnabled, memberV2ConfigurationEtag } from '../../src/modules/member-v2-configuration.js';
import { serverFinalizedMemberV2AttemptSchema } from '../../src/modules/member-v2-private.js';
import { canonical, hash } from '../../src/modules/revisions.js';

test('G02 strict configuration defaults and independent readiness gates fail closed', () => {
  assert.equal(parseMemberV2DeploymentEnabled('true'), true);
  for (const value of [true, 'TRUE', ' true', 'true ', undefined, 1, 'false']) assert.equal(parseMemberV2DeploymentEnabled(value), false);
  const config = disabledMemberV2Configuration();
  config.modules.games = true; config.games.verse = true; config.games.memory = true;
  for (const globalEnabled of [undefined, false, 'true', 1]) assert.equal(effectiveMemberV2Availability({ globalEnabled, published: config, configurationVersion: 1, implementedModules: ['games'], implementedGames: ['verse'] }).games.verse, false);
  assert.equal(effectiveMemberV2Availability({ globalEnabled: true, published: config }).modules.games, false);
  assert.equal(effectiveMemberV2Availability({ globalEnabled: true, published: config, configurationVersion: 1 }).modules.games, false);
  const result = effectiveMemberV2Availability({ globalEnabled: true, published: config, configurationVersion: 2, implementedModules: ['games'], implementedGames: ['verse'] });
  assert.equal(result.games.verse, true); assert.equal(result.games.memory, false);
  for (const published of [{ ...config, unknown: true }, { ...config, schemaVersion: 2 }, { schemaVersion: 1 }, { ...config, modules: { ...config.modules, games: 'true' } }]) assert.equal(effectiveMemberV2Availability({ globalEnabled: true, published, configurationVersion: 1, implementedModules: ['games'], implementedGames: ['verse'] }).games.verse, false);
  assert.equal(memberV2ConfigurationSchema.safeParse({ ...config, answerKey: [] }).success, false);
});
test('G02 identity choices, local guests and bounded server finalization remain strict seams', () => {
  const profile = { schemaVersion: 1, profileId: randomUUID(), version: 1, displayMode: 'alias', displayName: 'Synthetic' };
  for (const displayMode of ['alias', 'actualName', 'nickname']) assert.equal(memberV2ProfileProjectionSchema.safeParse({ ...profile, displayMode }).success, true);
  assert.equal(memberV2ProfileProjectionSchema.safeParse({ ...profile, displayMode: 'hidden', displayName: null }).success, true);
  assert.equal(memberV2ProfileProjectionSchema.safeParse({ ...profile, displayMode: 'hidden' }).success, false);
  assert.equal(memberV2GuestPracticeSchema.safeParse({ schemaVersion: 1, mode: 'guestPractice', persistence: 'browserLocal', gameKind: 'verse' }).success, true);
  assert.equal(memberV2GuestPracticeSchema.safeParse({ schemaVersion: 1, mode: 'guestPractice', persistence: 'browserLocal', gameKind: 'verse', guestId: 'stored' }).success, false);
  const binding = { schemaVersion: 1, churchId: randomUUID(), gameKind: 'verse', contentRevisionId: randomUUID(), publicContentHash: 'a'.repeat(64), scoringPolicyVersion: 'v1' };
  const receipt = { schemaVersion: 1, sessionId: randomUUID(), binding, mode: 'memberPractice', timeZone: 'Pacific/Auckland', startedAt: new Date().toISOString() };
  assert.equal(memberV2SessionReceiptSchema.safeParse(receipt).success, true);
  assert.equal(memberV2SessionReceiptSchema.safeParse({ ...receipt, timeZone: 'invented/zone' }).success, false);
  assert.equal(memberV2SessionReceiptSchema.safeParse({ ...receipt, timeZone: 'UTC' }).success, true);
  const attempt = { id: randomUUID(), churchId: binding.churchId, sessionId: randomUUID(), binding, finalizationId: randomUUID(), finalizedAt: new Date().toISOString(), result: 'completed', normalizedScore: 0 };
  for (const normalizedScore of [0, 1000]) assert.equal(serverFinalizedMemberV2AttemptSchema.safeParse({ ...attempt, normalizedScore }).success, true);
  assert.equal(serverFinalizedMemberV2AttemptSchema.safeParse({ ...attempt, churchId: randomUUID() }).success, false);
  for (const normalizedScore of [-1, 1001, 1.5, '100']) assert.equal(serverFinalizedMemberV2AttemptSchema.safeParse({ ...attempt, normalizedScore }).success, false);
});
test('G02 canonical configuration binds tenant, author, revision, number and payload', () => {
  const churchId = randomUUID();
  assert.equal(memberV2ConfigurationEtag(churchId.toUpperCase(), 1), memberV2ConfigurationEtag(churchId, 1));
  assert.throws(() => memberV2ConfigurationEtag('invalid', 1));
  const row = { id: randomUUID(), church_id: randomUUID(), number: 1, schema_version: 1, author_id: 'synthetic', payload: disabledMemberV2Configuration(), canonical_bytes: '', hash: '' };
  row.canonical_bytes = canonical({ schemaVersion: 1, churchId: row.church_id, revisionId: row.id, number: row.number, authorId: row.author_id, payload: row.payload }); row.hash = hash(row.canonical_bytes);
  assert.deepEqual(verifyMemberV2ConfigurationRevision(row), row.payload);
  for (const changed of [{ church_id: randomUUID() }, { author_id: 'other' }, { id: randomUUID() }, { number: 2 }, { hash: '0'.repeat(64) }]) assert.throws(() => verifyMemberV2ConfigurationRevision({ ...row, ...changed }));
});
test('G02 public envelopes reject private fields and events reject arbitrary sensitive payloads', () => {
  const event = { schemaVersion: 1, eventId: randomUUID(), churchId: randomUUID(), type: 'member-v2.configuration-drafted.v1', occurredAt: new Date().toISOString(), source: { entity: 'member-v2-configuration', id: randomUUID(), version: 1 }, actorClass: 'member', payload: { revisionId: randomUUID(), hash: 'a'.repeat(64) } };
  assert.equal(memberV2EventSchema.safeParse(event).success, true);
  for (const key of ['notes', 'prayer', 'answers', 'email', 'name', 'prompt']) assert.equal(memberV2EventSchema.safeParse({ ...event, payload: { ...event.payload, [key]: 'private' } }).success, false);
  assert.equal(memberV2SessionReceiptSchema.safeParse({ memberId: 'private', privateHash: 'a'.repeat(64) }).success, false);
});
