# G02 proposed foundation contract review

Status: proposed v0.1 for ORCH/owner review; not approved or implemented. Scope is G02.A01–A04/U01 only. Inputs: DATA/SECURITY role packets, G02 discovery and requirements, existing preview/simulation contracts, and the source/test files cited below. G01.1 owner approval and ongoing G01.2 simplification are supplied by ORCH. No master directive, game specification, schema/source edit, migration execution, database connection, test run, Azure action or deployment was performed. This document is the only changed file. This combined contract review is not independent security approval of future implementation.

## Capability boundary

Keep all existing membership arrays and `roleCapabilities` behavior unchanged, including the unusually broad contributor grants and admin's lack of content-edit/AI grants. Do not rewrite existing roles, infer authority from a role name, or silently grant new powers to existing memberships/invitations. `onboarding-routes.ts` assigns entire role arrays on role change: a future explicit V2 grant must have a deliberate lifecycle rather than being accidentally removed or restored by routine role assignment.

Proposed explicit capability names (not existing grants):

| Operation | Required authority | Default at G02 |
| --- | --- | --- |
| Read safe effective presentation/availability | Existing public church resolution or active membership, according to current reading policy | Existing study reading preserved; new availability false |
| Read configuration draft/history; save draft | `member-v2:configure` with contributor access/MFA | Nobody receives this new capability automatically |
| Publish/restore configuration | `member-v2:publish` with contributor access/MFA; exact reviewed revision/hash | Nobody automatically; draft authority alone insufficient |
| Draft game content | `games:edit` with contributor access/MFA | Typed future seam only |
| Review game content | `games:review` with contributor access/MFA; cannot review own authored revision | Typed future seam only |
| Publish game content | `games:publish` with contributor access/MFA; exact approved revision/hash and current authority | Typed future seam only |
| Edit own ranking profile / enroll / opt out | Active member identity plus ownership, eligibility and explicit consent; no staff capability substitutes for consent | No live operation or enrollment |
| Configure competitions / moderate names or scores | `rankings:configure` / `rankings:moderate` with contributor access/MFA | Typed future seam only; no identity-unmask grant |
| Finalize earned score | Server validator for bound session/revision/policy; never a client or administrative score-write grant | Disabled |

Use `tenantRoutes(...,'member')` deliberately for future self-service member operations; default `tenantRoutes` access is contributor. Each administrative handler must call `requireCapability`; use existing CSRF, active membership, transaction-local church/user/permission context, idempotency and ETag plumbing. Navigation visibility is only presentation. Add no new SECURITY DEFINER function/public role bypass without separate review. Decisions on who receives each new capability and how grants are managed remain unresolved under G02.A01; defaults deny access safely meanwhile.

## Tenant configuration and flags

Proposed storage: `member_v2_config_revisions` (immutable church-scoped canonical snapshots) and `member_v2_configuration` (one tenant head with draft/published revision pointers and integer version). Use compound `(church_id,id)` identities and compound foreign keys, positive revision/version checks, hash verification bound to tenant/author/schema version/payload, both ENABLE and FORCE RLS, and tenant policies using transaction-local `app.church_id`. Reuse the existing immutable trigger convention: `migrate.ts` discovers triggers named `immutable` and revokes runtime UPDATE/DELETE. Immutable history belongs in new tables, not existing plan/content aggregate kinds.

An absent row synthesizes disabled defaults without writing or backfilling. Proposed known module keys are `homepage`, `studyReader`, `games`, `rankings`, `groups`, `growth`, `insights`; these refer only to replacement/new V2 surfaces, never disable canonical existing study routes. Each stored value is a strict boolean default false; unknown input keys fail validation. Missing/unknown stored keys, malformed configuration, unsupported schema version and absent published revision cannot enable a module. Effective availability is the intersection of deployment kill switch, supported/functional server implementation and that tenant's published enabled flag, with game publication and ranking eligibility/consent as additional gates. A tenant flag cannot override a deployment kill switch. Ship deployment flags false. A draft or approved-but-unpublished revision never changes effective availability.

Read effective church timezone from existing `churches.time_zone` using the current server context; do not copy a fixed timezone/cadence into defaults or trust client timezone. Future sessions bind their resolved timezone at creation for reproducibility. Configuration cannot change study reading policy, theme publication, approval policy, identity, consent or provider settings through an alternate path.

Commands require If-Match against the head/version and use `idempotentCommand`; stale updates fail, replay returns the original result, and conflicting key reuse fails. Publication/restore increments version and produces a new immutable snapshot/audit entry; restore never mutates prior history. Exact approval/reviewer rules require explicit contract approval before a publish endpoint is implemented. Public/member-safe projection contains schema/config version and effective presentation/availability only, omitting drafts, authors, audit details, private configuration and member identities. Reuse existing `public_church`/study-reader resolution rather than exposing config tables to guest SQL. Cache policy initially remains existing API `no-store`.

## Public and private game boundaries

G01 demonstration normalization and browser-local editor fixtures are not production scoring/content contracts. Keep them separate. Freeze the six-kind identifier mapping in the shared contract with ORCH before game work; this review does not infer production identifiers or schemas from demos.

| Contract | Proposed required fields / invariant | Exposure |
| --- | --- | --- |
| Playable content DTO | `schemaVersion`, `churchId`, `gameKind`, immutable `contentRevisionId`, public content hash, `scoringPolicyVersion`, safe instructions/source/playable payload | Explicit allowlist generated for clients; no private answer payload |
| Private content revision | Above identity plus canonical private payload/hash, author and approval/publication references | Backend-only schema; correct solutions, unrevealed matching/order, validation secrets never enter generated frontend contracts, logs or public events |
| Session | ID, church, authenticated actor or explicit guest-local mode, `guestPractice` / `memberPractice` / `ranked`, bound content revision/private hash/policy version, server timezone and timestamps | Public receipt omits actor subject/private hash; no ranked start at G02 |
| Completion request | Session ID, bounded game-specific input, idempotency identity | No client-authored earned score, enrollment, actor, tenant, authoritative completion timestamp or policy choice |
| Finalized attempt | Server-derived completion/result, normalized integer score 0–1000, immutable session/content/policy binding, unique finalization identity | Future authoritative persistence only; G02 creates no points or leaderboard data |
| Ranking profile | Church/member owner, version, eligibility separate from enrollment, consent policy/reference, alias/display mode and opt-out | Private member identity never in public projection; current display choice controls later ranking views; no public rank endpoint |

Use strict schemas and separate exports for public DTOs and private records. Extend the current Zod generator only with allowlisted client-safe schemas; it currently emits every registered schema into frontend types and JSON schema. Do not register private content/session/identity schemas wholesale. Game-specific validation/scoring belongs to later game owners. Guest practice remains browser-local at this gate, with no guest server identifier or retention silently introduced. Keep profile/session/attempt/event contracts typed and disabled without creating empty personal-data tables until retention/eligibility policy is resolved; G02.A03 requires infrastructure seams, not live enrollment or scoring.

Proposed event envelope: `schemaVersion`, `eventId`, `churchId`, allowlisted `type`, `occurredAt`, source entity ID/version, actor classification and strict type-specific payload. Write atomically with the state transition, no sensitive text/answer keys/contact/real-name claims, no provider sends. Existing outbox uniqueness `(church_id,type,resource_id)` cannot represent successive versions of one resource unchanged. Before emitting repeated config events, define a deterministic per-transition event identity (and resource semantics) or add a separate versioned event table with source-version uniqueness. Do not silently reuse source ID for all revisions or modify existing publication worker behavior. Audit-only config changes are adequate until that event contract is approved.

## Exact candidate implementation files

These are proposed ownership boundaries, not permission to edit now. Coordinate the migration number immediately before assignment; current sequence ends at 048.

| Candidate file | Change |
| --- | --- |
| `docs/member-experience-v2/contracts/foundation-v1.md` | Freeze approved matrix, DTO/private boundary, revision/event semantics and grant lifecycle |
| `backend/migrations/049_member_v2_foundation.sql` | Add only configuration head/revisions, constraints, immutable trigger and forced tenant RLS; no membership mutation or participation backfill |
| `backend/contracts/member-v2.ts` | Strict shared safe configuration/game/session/profile/event DTO schemas; no game formulas |
| `backend/src/modules/member-v2-private.ts` | Backend-only private typed content/session/attempt/profile seams, no executable score acceptance |
| `backend/src/modules/member-v2-configuration.ts` | Disabled defaults, effective flag calculation, concurrency/revision/audit helpers |
| `backend/src/api/member-v2-routes.ts` | Explicit capability-protected configuration routes once publication/grant contract approved |
| `backend/src/infrastructure/config.ts` | Strict deployment flag parsing; absent/malformed cannot enable |
| `backend/src/infrastructure/database.ts` | Schema readiness check for required foundation relations while retaining current checks |
| `backend/src/app.ts` | Register only functional configuration routes; no game/rank navigation or placeholder endpoints |
| `backend/scripts/contracts.mjs`, `backend/contracts/payload-schemas.json`, `frontend/lib/generated/contracts.ts` | Allowlisted generation and resulting reviewed artifacts |
| `backend/tests/unit/member-v2-contracts.test.ts` | Strict schema/public projection and fail-closed flag tests |
| `backend/tests/integration/member-v2-foundation.test.ts` | Synthetic two-tenant configuration permissions/isolation/concurrency tests |
| `backend/tests/integration/migrations.test.ts` | Add 048-to-foundation upgrade, failed-step recovery and grant-preservation fixtures |

Avoid editing existing role maps, study payloads, publication worker, game demo components or old migration SQL. `migrate.ts` needs no modification for config tables following the immutable-trigger convention. Its blanket runtime table DML grant makes explicit immutable triggers and tenant RLS essential; a one-off REVOKE embedded only in migration SQL would be overwritten by final migration grants.

## Focused isolated migration verification proposal

Reuse Node 24, PostgreSQL 17, `tsx --test` and serial integration execution already present in `.github/workflows/check.yml`; no new test runner or hosted resource. Existing `backend/tests/integration/migrations.test.ts::isolatedDatabase` creates `gather_migration_<32hex>` databases and cleans up; `runtime-boundary.test.ts` demonstrates runtime-role checks and two-tenant RLS. Migration helper currently checks base database name but not host. Before executing the proposed local fixture, require both an explicit loopback host (`localhost`/`127.0.0.1`) and exact base database name (`gather_test`/`gather_ci_test`), set test-only URLs/credentials explicitly without printing them, and keep external services false. Do not inherit an uninspected repository `.env`: `migrate.ts` imports config's nonproduction environment loader. Prefer a fresh disposable local PostgreSQL instance using the CI fixture configuration so cluster-global `gather_runtime` and advisory migration locks cannot affect another application.

One focused batch after implementation: from repository root run `node --import tsx --test --test-concurrency=1 backend/tests/integration/migrations.test.ts backend/tests/integration/runtime-boundary.test.ts backend/tests/integration/member-v2-foundation.test.ts` with the verified local-only test environment. This is a proposed command; it was not run. Follow with the existing required CI baseline once the candidate is ready; do not report targeted tests as full baseline or hosted staging evidence.

Required fixture assertions:

1. Build 001–048 from unchanged files into an isolated database; insert two synthetic tenants, role/capability arrays including custom grants, published public/member study fixtures and representative old data. Apply the candidate; compare old grants/data and canonical guest/member access before/after. Include admin, contributor, approver, publisher, moderator and member sessions, and nonprivileged capability stripping.
2. Fresh install passes `assertRuntime`/`assertSchema`; every new church table enables and forces RLS. Cross-tenant reads disappear; cross-tenant insert/update/reassignment and mismatched compound parent references fail. Member-private projection/answer-key leakage checks happen at handlers as well as SQL.
3. Reapply migration and compare names/checksums/applied timestamps unchanged. Existing tampered-history test continues rejecting modified checksums. Never change historical SQL to simulate a failure.
4. Exercise genuine candidate-step transaction failure using an isolated conflicting fixture or a narrowly injected test-only SQL fault; confirm the candidate migration marker and partial new objects are absent, old data unchanged; remove the synthetic obstruction, rerun, verify convergence. Existing `migrate` commits earlier migrations individually: recovery expectations are per failed migration, not an all-history rollback.
5. Concurrent configuration writes prove one winning version, stale If-Match rejection and exactly one publication/audit result per idempotency identity. Missing/unknown/malformed flags, unsupported config and disabled deployment return no enabled new features. Test old application reads against additive schema with new modules disabled; rollback application code without dropping new data.

## Security findings and remaining blockers

- G02.A01: capability assignment/grant lifecycle, config publication approval semantics and event source-version identity need explicit frozen decisions before affected implementation. Preserve D006 behavior rather than silently resolving broad contributor authority here.
- G02.A03: ranking identity/eligibility/minors/consent/retention policy remains an activation blocker (D004), not a blocker to disabled types. No SMS contact/group membership/demo play creates eligibility or enrollment.
- G02.A04: no verified hosted staging boundary is established by this review. Local isolated PostgreSQL/CI is valid migration evidence, not hosted staging evidence. Protected production design preview is not schema staging. ORCH must resolve the authorized staging/deployment target and retain disabled-feature recovery evidence before claiming gate completion.
- Runtime tenant RLS alone does not enforce same-tenant owner privacy or redact answers. Future profile/game endpoints need explicit owner/capability checks and safe projections; do not grant all tenant members raw private-record access through a generic DTO/route.

Handoff: G02.A01–A04/U01 remain unimplemented/unverified by this artifact. Changed file: this review only. Commands performed: scoped source/document reads and document creation; tests not run. No commit created, contract remains proposed v0.1. ORCH owns approval reconciliation, implementation assignment, independent security verification, baseline and release evidence.
