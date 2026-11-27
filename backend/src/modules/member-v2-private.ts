// Backend-only seams. No persistence, score acceptance, consent policy or game validators at G02.
import { z } from 'zod';
import { memberV2ContentBindingSchema } from '../../contracts/member-v2.js';
export type MemberV2ContentBinding = z.infer<typeof memberV2ContentBindingSchema>;
export interface PrivateMemberV2Content<PrivatePayload> {
  binding: MemberV2ContentBinding; privatePayload: PrivatePayload; privateHash: string;
  authorId: string; approval: { reviewerId: string; revisionId: string; hash: string } | null;
}
export interface PrivateMemberV2Profile {
  churchId: string; memberId: string; version: number;
  eligibility: 'unresolved' | 'eligible' | 'ineligible';
  consent: { policyVersion: string; referenceId: string; acceptedAt: string } | null;
  enrolled: boolean; optedOut: boolean;
}
export interface PrivateMemberV2Session {
  id: string; churchId: string; memberId: string; mode: 'memberPractice' | 'ranked';
  binding: MemberV2ContentBinding; privateHash: string; timeZone: string; startedAt: string;
}
export const serverFinalizedMemberV2AttemptSchema = z.strictObject({ id: z.uuid(), sessionId: z.uuid(), churchId: z.uuid(), binding: memberV2ContentBindingSchema, finalizationId: z.uuid(), finalizedAt: z.iso.datetime(), result: z.enum(['completed', 'incomplete']), normalizedScore: z.number().int().min(0).max(1000) }).refine(value => value.churchId === value.binding.churchId, 'Attempt and bound content must belong to the same church');
export type ServerFinalizedMemberV2Attempt = z.infer<typeof serverFinalizedMemberV2AttemptSchema>;
export interface MemberV2ServerValidator<Input> {
  // Future implementation must validate bound content/policy and derive an integer score 0..1000.
  finalize(session: Readonly<PrivateMemberV2Session>, input: Input): Promise<ServerFinalizedMemberV2Attempt>;
}
