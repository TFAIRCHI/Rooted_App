# Member V2 foundation v1 — G02 disabled candidate

Contract version: foundation-v1, schemaVersion 1. Implements TASK-r2 technical boundaries; this is a candidate, not activation or privacy-policy approval. D004 eligibility/consent/retention, D006 capability grant lifecycle, configuration publication approval semantics and D010 staging remain unresolved. No capability is assigned, guest identifier stored, member enrolled or provider invoked.

## Configuration and authorization

`backend/contracts/member-v2.ts` owns strict safe DTO schemas. `memberV2ConfigurationSchema` contains only schemaVersion, module flags and independent game flags. All booleans are required; missing/unknown/malformed fields invalidate the document and effective availability fails closed. Module identifiers are homepage, studyReader, games, rankings, groups, growth, insights, journeys, coWriter, community and memberAi. Groups reuse existing tenant context and do not substitute for Community. Existing church timezone/theme and canonical study reading remain authoritative and independent of V2 flags. Configuration cannot change them.

`parseMemberV2DeploymentEnabled` enables only the exact environment string `true`. `effectiveMemberV2Availability` intersects an explicit boolean deployment enable, a valid published configuration and positive configuration version, explicit implemented module registry, and individual implemented game registry. No registry defaults to enabled. Game availability additionally requires the games module. The `published` argument is exclusively for a future integrity-verified approved published snapshot, never a draft. G02 has no published configuration, publication reader or route; absent publication always disables every new feature. Draft saves do not change availability. This pure helper is not a publication or game-content approval check; future routes must apply approved content, eligibility and consent gates too.

`member-v2:configure` is required for draft/head/history SQL access and guarded helper reads/saves. Both new tables force tenant RLS and inspect the existing JSON array `app.permissions` in addition to `app.church_id`. `Database.transaction` supplies active membership and strips permissions for nonprivileged sessions; future routes must also use contributor access/MFA, CSRF and `idempotentCommand`. Existing role arrays remain unchanged. Future publication requires separately assigned `member-v2:publish` and exact reviewed revision/hash/current reviewer authority. No publication helper exists at G02. A database CHECK requires the published pointer to remain NULL until a separately reviewed migration changes that boundary.

Storage is only `member_experience_config_revisions` and `member_experience_configuration`, migration 049. Revisions are church-scoped immutable snapshots, unique by church/revision number, bound to an author membership using a compound FK. A deterministic canonical SHA-256 envelope contains schemaVersion, churchId, revisionId, number, authorId and strict payload. `verifyMemberV2ConfigurationRevision` verifies every field before draft projection. The head references its draft and reserved published pointer using compound FKs. The head version must match the referenced draft number; update must increment exactly once; tenant identity and deletion/reset are prohibited. No backfill occurs. The conventional trigger named `immutable` rejects revision UPDATE/DELETE even when a privileged writer has blanket DML; the existing migrator also removes runtime UPDATE/DELETE grants.

Absent head reads synthesize disabled defaults with version 0 and no writes. `memberV2ConfigurationEtag(churchId, version)` yields `"member-v2:<church UUID>:<integer>"`. Saves require exact If-Match (428 missing, 412 stale), serialize first and subsequent saves using a transaction advisory lock, create one immutable revision, advance the head with an exact version predicate and append existing audit metadata (version/hash only). Caller owns the transaction; future HTTP commands must reuse existing idempotency wrapping for replay/conflicting-key behavior. There is no new endpoint or executable idempotency/publishing lifecycle at this gate.

Church UUID input is validated and normalized to lowercase for draft reads/saves, ETags, canonical hash envelopes and advisory lock domains. Uppercase/lowercase spellings therefore refer to the same tenant configuration and exact version.

## Shared game and identity boundary

ORCH froze these technical kind identifiers for this new contract; there is no retrospective mapping of persisted production game data:

| Identifier | Game |
| --- | --- |
| verse | Complete the Verse |
| knowledge | Bible Knowledge |
| match | Scripture Match |
| timeline | Biblical Timeline |
| wordsearch | Word Search |
| memory | Memory Cards |

`memberV2ContentBindingSchema` binds church, game kind, immutable revision ID, public content hash and scoring-policy version. Game owners supply strict allowlisted safe playable payloads later. G02 deliberately defines no generic unknown playable payload or answers. `memberV2SessionReceiptSchema` includes a bound safe content identity, server-resolved timezone/start time, and explicit memberPractice/ranked mode, without member subject/private hash. These DTOs do not activate either mode. `memberV2GuestPracticeSchema` explicitly describes browserLocal guestPractice without a guest/server identifier.

`memberV2ProfileProjectionSchema` permits alias, actualName, nickname or hidden display modes and only the selected displayName; hidden requires NULL. It exposes no account ID, email, phone or consent evidence. No real name is populated, and eligibility/display moderation policy remains unresolved. Backend-only `PrivateMemberV2Profile` separates eligibility, explicit consent policy/reference, enrollment and opt-out from member ownership. Practice/group/SMS participation never supplies consent.

`backend/src/modules/member-v2-private.ts` is backend-only and must never be registered with the frontend generator. Its generic private-content hook includes private payload/hash, author and exact review reference; private sessions bind member, content/hash/policy and resolved church timezone. `serverFinalizedMemberV2AttemptSchema` strictly validates integer normalized scores 0..1000 and server finalization/session/content identities. `MemberV2ServerValidator` is a future typed interface only: no implementation, client score acceptance or score storage exists. No profile/session/attempt/private-content tables are created.

Safe DTOs currently have no frontend consumer and are not registered in `contracts.mjs`; the generator and generated frontend artifacts remain unchanged. A future explicit safe consumer may import selected schemas from `backend/contracts/member-v2.ts` and add only reviewed allowlisted DTOs to the generator. Never export the private module or generate a client contract from a private record.

## Events and recovery

`memberV2EventSchema` defines only `member-v2.configuration-drafted.v1`, with schemaVersion/eventId/churchId/time, source entity+ID+positive version, actor class and strict revisionId/hash payload. Arbitrary private text, prayer, notes, prompts, answers, contact/name claims and provider sends are excluded. No event is emitted and no outbox/consumer changes occur. Future consumers must deduplicate eventId and unique (church, type, source entity, source ID, source version); event storage and deterministic producer identity must be reviewed before use. Existing outbox resource uniqueness cannot stand in for that versioned contract. G02 draft writes use existing audit only.

Recovery keeps the additive schema/history and rolls application code back with flags disabled; do not drop stored data to undo a deployment. Local synthetic migration/RLS/concurrency verification is separate from hosted staging evidence. See G02/DATA-HANDOFF.md for actual commands and limits.
