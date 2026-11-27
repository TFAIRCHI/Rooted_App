import { z } from 'zod';
import { IANAZone } from 'luxon';

export const memberV2ModuleKeys = ['homepage', 'studyReader', 'games', 'rankings', 'groups', 'growth', 'insights', 'journeys', 'coWriter', 'community', 'memberAi'] as const;
export const memberV2GameKinds = ['verse', 'knowledge', 'match', 'timeline', 'wordsearch', 'memory'] as const;
export const memberV2GameKindSchema = z.enum(memberV2GameKinds);
const flags = z.strictObject({ homepage: z.boolean(), studyReader: z.boolean(), games: z.boolean(), rankings: z.boolean(), groups: z.boolean(), growth: z.boolean(), insights: z.boolean(), journeys: z.boolean(), coWriter: z.boolean(), community: z.boolean(), memberAi: z.boolean() });
const games = z.strictObject({ verse: z.boolean(), knowledge: z.boolean(), match: z.boolean(), timeline: z.boolean(), wordsearch: z.boolean(), memory: z.boolean() });
export const memberV2ConfigurationSchema = z.strictObject({ schemaVersion: z.literal(1), modules: flags, games });
export type MemberV2Configuration = z.infer<typeof memberV2ConfigurationSchema>;
export const memberV2AvailabilitySchema = z.strictObject({ schemaVersion: z.literal(1), configurationVersion: z.number().int().nonnegative(), modules: flags, games });
export const memberV2ContentBindingSchema = z.strictObject({ schemaVersion: z.literal(1), churchId: z.uuid(), gameKind: memberV2GameKindSchema, contentRevisionId: z.uuid(), publicContentHash: z.string().regex(/^[a-f0-9]{64}$/), scoringPolicyVersion: z.string().min(1).max(80) });
// Game owners must supply strict allowlisted playable payload schemas; no unknown payload is exposed here.
export const memberV2SessionReceiptSchema = z.strictObject({ schemaVersion: z.literal(1), sessionId: z.uuid(), binding: memberV2ContentBindingSchema, mode: z.enum(['memberPractice', 'ranked']), timeZone: z.string().min(1).max(100).refine(value => IANAZone.isValidZone(value), 'A valid IANA timezone is required'), startedAt: z.iso.datetime() });
export const memberV2GuestPracticeSchema = z.strictObject({ schemaVersion: z.literal(1), mode: z.literal('guestPractice'), persistence: z.literal('browserLocal'), gameKind: memberV2GameKindSchema });
export const memberV2ProfileProjectionSchema = z.strictObject({ schemaVersion: z.literal(1), profileId: z.uuid(), version: z.number().int().positive(), displayMode: z.enum(['alias', 'actualName', 'nickname', 'hidden']), displayName: z.string().min(1).max(80).nullable() }).refine(value => value.displayMode === 'hidden' ? value.displayName === null : value.displayName !== null);
export const memberV2EventSchema = z.strictObject({ schemaVersion: z.literal(1), eventId: z.uuid(), churchId: z.uuid(), type: z.literal('member-v2.configuration-drafted.v1'), occurredAt: z.iso.datetime(), source: z.strictObject({ entity: z.literal('member-v2-configuration'), id: z.uuid(), version: z.number().int().positive() }), actorClass: z.enum(['member', 'system']), payload: z.strictObject({ revisionId: z.uuid(), hash: z.string().regex(/^[a-f0-9]{64}$/) }) });
