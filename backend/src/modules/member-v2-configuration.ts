import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { PoolClient } from 'pg';
import { memberV2ConfigurationSchema, memberV2AvailabilitySchema, memberV2GameKinds, memberV2ModuleKeys, type MemberV2Configuration } from '../../contracts/member-v2.js';
import { demand } from '../api/errors.js';
import { requireCapability, type Membership } from '../infrastructure/database.js';
import { audit } from './editorial.js';
import { canonical, hash } from './revisions.js';

export const memberV2Capabilities = { configure: 'member-v2:configure', publish: 'member-v2:publish' } as const;
export const parseMemberV2DeploymentEnabled = (value: unknown): boolean => value === 'true';
export function disabledMemberV2Configuration(): MemberV2Configuration {
  return { schemaVersion: 1, modules: { homepage: false, studyReader: false, games: false, rankings: false, groups: false, growth: false, insights: false, journeys: false, coWriter: false, community: false, memberAi: false }, games: { verse: false, knowledge: false, match: false, timeline: false, wordsearch: false, memory: false } };
}
// Caller must supply only an integrity-verified, approved published revision. G02 has none.
// Readiness is an explicit server-owned registry, never tenant/client input.
export function effectiveMemberV2Availability(input: { globalEnabled?: unknown; published?: unknown; configurationVersion?: number; implementedModules?: readonly string[]; implementedGames?: readonly string[] }) {
  const disabled = disabledMemberV2Configuration();
  const parsed = memberV2ConfigurationSchema.safeParse(input.published);
  const version = input.configurationVersion;
  const validVersion = Number.isSafeInteger(version) && (version ?? 0) > 0;
  const enabled = input.globalEnabled === true && parsed.success && validVersion;
  if (enabled && parsed.success) {
    for (const key of memberV2ModuleKeys) disabled.modules[key] = parsed.data.modules[key] && input.implementedModules?.includes(key) === true;
    for (const key of memberV2GameKinds) disabled.games[key] = disabled.modules.games && parsed.data.games[key] && input.implementedGames?.includes(key) === true;
  }
  return memberV2AvailabilitySchema.parse({ ...disabled, configurationVersion: validVersion ? version : 0 });
}
const churchIdSchema = z.uuid().transform(value => value.toLowerCase());
export const memberV2ConfigurationEtag = (churchId: string, version: number) => `"member-v2:${churchIdSchema.parse(churchId)}:${version}"`;
interface RevisionRow { id: string; church_id: string; number: number; schema_version: number; author_id: string; payload: unknown; canonical_bytes: string; hash: string }
export function verifyMemberV2ConfigurationRevision(row: RevisionRow) {
  const payload = memberV2ConfigurationSchema.parse(row.payload);
  const expected = canonical({ schemaVersion: 1, churchId: row.church_id, revisionId: row.id, number: row.number, authorId: row.author_id, payload });
  demand(row.schema_version === 1 && expected === row.canonical_bytes && hash(expected) === row.hash, 409, 'revision_integrity', 'Configuration revision binding failed');
  return payload;
}
export async function readMemberV2ConfigurationDraft(client: PoolClient, churchId: string, member: Membership) {
  requireCapability(member, memberV2Capabilities.configure);
  churchId = churchIdSchema.parse(churchId);
  const result = await client.query<RevisionRow & { version: number }>(`SELECT r.*,c.version FROM member_experience_configuration c JOIN member_experience_config_revisions r ON r.church_id=c.church_id AND r.id=c.draft_revision_id WHERE c.church_id=$1`, [churchId]);
  const row = result.rows[0];
  return row ? { version: row.version, etag: memberV2ConfigurationEtag(churchId, row.version), revisionId: row.id, hash: row.hash, payload: verifyMemberV2ConfigurationRevision(row) } : { version: 0, etag: memberV2ConfigurationEtag(churchId, 0), revisionId: null, hash: null, payload: disabledMemberV2Configuration() };
}
// Must run inside Database.transaction and, when exposed by a future route, idempotentCommand.
export async function saveMemberV2ConfigurationDraft(client: PoolClient, churchId: string, member: Membership, input: unknown, expected?: string) {
  requireCapability(member, memberV2Capabilities.configure);
  churchId = churchIdSchema.parse(churchId);
  const payload = memberV2ConfigurationSchema.parse(input);
  demand(expected, 428, 'precondition_required', 'If-Match is required');
  // Also serializes first saves where no head exists. Tenant-scoped, transaction-local lock.
  await client.query("SELECT pg_advisory_xact_lock(hashtext('member-v2:configuration'),hashtext($1))", [churchId]);
  const current = await readMemberV2ConfigurationDraft(client, churchId, member);
  demand(expected === current.etag, 412, 'revision_conflict', 'A newer configuration version exists');
  const version = current.version + 1;
  const revisionId = randomUUID();
  const bytes = canonical({ schemaVersion: 1, churchId, revisionId, number: version, authorId: member.userId, payload });
  const digest = hash(bytes);
  await client.query('INSERT INTO member_experience_config_revisions(church_id,id,number,schema_version,author_id,payload,canonical_bytes,hash) VALUES($1,$2,$3,1,$4,$5,$6,$7)', [churchId, revisionId, version, member.userId, payload, bytes, digest]);
  if (current.version === 0) await client.query('INSERT INTO member_experience_configuration(church_id,version,draft_revision_id) VALUES($1,$2,$3)', [churchId, version, revisionId]);
  else {
    const saved = await client.query('UPDATE member_experience_configuration SET version=$2,draft_revision_id=$3 WHERE church_id=$1 AND version=$4', [churchId, version, revisionId, current.version]);
    demand(saved.rowCount === 1, 412, 'revision_conflict', 'A newer configuration version exists');
  }
  await audit(client, churchId, member.userId, 'member-v2.configuration-drafted', revisionId, { version, hash: digest });
  return { version, etag: memberV2ConfigurationEtag(churchId, version), revisionId, hash: digest, payload };
}
