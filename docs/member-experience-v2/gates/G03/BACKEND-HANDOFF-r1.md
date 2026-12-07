# G03 backend handoff r1

Contract: `contracts/homepage-v1.md` and G03 DATA controlling final proposal/security addendum; welcome body follows the immutable TASK limit of 250 characters. G02 prerequisite recorded complete by ORCH at `8b3101f`. Worktree: `Rooted_App_member_v2_g03`, branch `initiative/member-v2-g03`. No commit, hosted calls, production DB queries, fake human approval or pilot publication performed.

## Owned implementation

- `backend/contracts/member-v2-homepage.ts`: strict desired/current/base branding, all eleven normalized theme tokens, Editorial/Quiet and Editorial/Sans serif enums, exact bundle inputs, public render-only snapshot, access/draft/history/logo/preview/public DTOs. Public appearance excludes desired/base branding and actors.
- `backend/src/modules/member-v2-homepage.ts`: V2 effective capabilities derived from current membership and server pilot settings; unchanged legacy arrays. Shared write lock order canonical church row → foundation configuration advisory → workspace → publication head. Exact schema/canonical/hash component, bundle and snapshot verification; mandatory workspace/publication If-Match. Draft does not activate branding. Exact current admin review/publisher checks, stale canonical brand rejection, atomic canonical theme/name publication, new-review restore and real cursor history.
- `backend/src/api/member-v2-homepage-routes.ts`: `memberV2HomepageRoutes(app,database,settings)`, contributor MFA and CSRF, fresh authority installed before idempotency replay and rechecked after write locks. Public endpoint resolves `public_church` ID then explicitly reads canonical church fields inside tenant context. Protected processed logo staging uses 5 MB processLogo and actual-byte SHA256+MIME command identity. Private processed asset serving requires selected church and configure.
- `backend/migrations/050_member_v2_homepage.sql`: seven additive forced-RLS companion tables; immutable appearance/bundle/review/publication/snapshot histories, exact next-version heads and exact current-review guards. Safe snapshots are separated physically from private publication actors/review evidence, so public SQL sees only minimal head and head-selected safe row. Public head policy does not depend on snapshot, avoiding recursion. No new SECURITY DEFINER or database role. Existing migrator recognizes `immutable` triggers and revokes UPDATE/DELETE grants automatically.
- `backend/migrations/checksums.json`: append 050 SHA256 only; 049 status changed to applied-production on ORCH evidence, unchanged hash.
- `backend/src/infrastructure/config.ts`: `parseMemberV2PilotChurchIds` strict JSON UUID list, malformed → empty; server `memberV2PilotChurchIds` setting.
- `backend/src/infrastructure/database.ts`: readiness for all seven homepage companion tables, no global authority reinterpretation.
- New focused unit/integration `member-v2-homepage.test.ts` suites.

Root owns app registration, DTO generator/generated artifacts, frontend helpers/integration and rollout ledger. No other source ownership intentionally changed.

## API integration

Protected base: `/v1/churches/:churchId/member-v2/homepage`.

GET `/access`: `{canConfigure,canPublish}`. GET base: `HomepageDraftV1`, ETag. GET `/history?before=<publication number>&limit=1..100`: descending real history, default20, `nextCursor:string|null`.

PUT `/draft`: `homepageDraftInputV1Schema`, workspace If-Match → 201 HomepageDraftV1.
POST `/preview`: `homepageExactInputV1Schema`, workspace If-Match → HomepagePreviewV1.
POST `/review-requests`: same → `{requested:true,bundleId,bundleHash}`.
POST `/reviews`: same, current admin publisher → `{reviewId,bundleId,bundleHash}`.
POST `/publish`: `homepagePublishInputV1Schema`, publication If-Match → `{schemaVersion:1,publicationId,publicationVersion,etag}`.
POST `/restore`: `homepageRestoreInputV1Schema`, workspace If-Match, current admin publisher → new HomepageDraftV1, no activation.
POST `/assets/logo`: multipart single PNG/JPEG/WebP → HomepageLogoV1; GET `/assets/:id/:variant` for protected reencoded `mark|lockup|preview` bytes.

Every command uses Idempotency-Key; JSON commands include body and If-Match in request identity. Multipart identity includes digest of actual original uploaded bytes and MIME. Public GET `/v1/public/churches/:slug/member-v2/homepage` → PublishedHomeResponseV1, no-store. Only `homepage` is implemented in G03 availability; canonical old study reader is independent. Flag-off/unconfigured/no-publication/integrity failure yields disabled homepage while canonical brand remains readable. Later authorized legacy brand edits remain live canonical presentation; historical reviewed snapshot records the old publication provenance.

## Validation and remaining limits

At initial handoff, only source inspection, schema/source writes and git diff/status inspection ran. No dependency installation, typecheck, tests, migrations, provider calls, cloud operations or commits ran by DATA. ORCH owns serialized guarded checks; result updates follow below. No test uses production identities or credentials. Integration demands explicit loopback127.0.0.1:54350 URL, creates its own disposable gather_g03_UUID database and drops only that validated generated name.

Focused unit suite covers strict schemas/enums/unknown fields/text bounds/all tokens, pilot/global fail-closed behavior, current capability derivation and removal of unsupported delegation, foreground/focus contrast, complete public envelope identity/payload/hash tampering.

Focused integration suite covers additive049→050 upgrade, partial050 transaction rollback/recovery, reapply metadata stability, preserved role arrays, nonowner runtime/forced RLS/two tenants, unauthorized old delegated rights, contributor denied SQL review, exact reviews and missing review, stale canonical brand with no activation, atomic canonical name/theme and reserved NULL foundation pointer, head-only public safe rows and no private graph, restore requiring fresh review, real history pagination, concurrent exact workspace saves, API authorization before successful replay after downgrade, live canonical legacy-name change, disabled public fallback.

Independent SECURITY implementation review, parent validation results, responsive/browser acceptance, deployment preflight and actual real authenticated pilot-admin review/publication remain ORCH dependencies. Initial activation is intentionally absent. No immutable migration changes may follow application to any environment without ORCH coordination and checksum synchronization.

## Coordinated validation update and security refinements

ORCH initial unit batch: PASS 5/5. ORCH initial integration: six runtime-boundary cases PASS; G03 case failed named `G03-head-upsert` because PostgreSQL BEFORE INSERT guards run before ON CONFLICT UPDATE. Authorized focused repair1 changes helper workspace/publication-head writes to explicit initial INSERT versus current-version UPDATE with affected-row precondition checks. Migration050 and its hash remain unchanged: `72a8826d54a38efa239bdad0fc9c20c2b63b8fbb1af1f560b59cfd7157d38db8`.

Independent SECURITY findings S1/S2 addressed in source, pending coordinated runtime revalidation:

- S1: strict safe snapshot binding now includes opaque `brandActivation:{themeRevisionId,hash}` obtained from canonical current brand immediately after atomic activation, before snapshot serialization. This records reviewed activation provenance without exporting desiredBrand/baseBrand or private actors. The complete envelope hash covers this binding; unit fixture includes activation-field tamper rejection.
- S2: root adds an optional authorization callback to `idempotentCommand`, after its advisory lock and before cached SELECT. Both G03 JSON and staged-logo callsites install and require current homepage authority in that callback, closing revocation while a replay waits for the command lock. All legacy callers retain default behavior.

Separately named `G03 supplemental` realPG test adds actual PNG multipart staging, same-byte replay/different-byte idempotency conflict, 5 MB rejection, protected processed-byte read/public unpublished denial, cross-tenant asset validation, revoked reviewer rejection with unchanged canonical state, immutable snapshot SQL denial, corrupt-snapshot disabled fallback, and a queued cached replay blocked behind its exact PG advisory lock while current contributor authority is revoked. The request must return403 after lock release.

DATA has still run no tests/migrations; ORCH owns focused named reruns and evidence logs. Final results pending at this update.

Additional named repair evidence: affected snapshot unit PASS under ORCH. First focused G03 rerun exposed owned-local testbase050 line-ending drift from the initial pre-normalization migration; ORCH will reset only its disposable local G03 gather_test base rather than rewrite applied checksums. Supplemental initially failed a raw JSON serialization-order assertion; named assertion repair1 compares parsed response deep equality, preserving every returned field/id. Persisted-schema integrity repair1 changes homepage-only private appearance/bundle/config validation failures to409 `revision_integrity`; valid client-input schema failures remain422. Added a focused malformed-appearance unit assertion and corrupt persisted appearance API assertion. No050 SQL/hash changes. Final focused runtime results remain pending from ORCH.

ORCH focused PG update: supplemental case PASS (actual multipart/replay/logo privacy, queued replay revocation, revoked reviewer, immutable and corrupt-public fallback). Main workflow passed earlier head/restore/concurrency/replay steps but final public-route lookup returned404 because synthetic fixture retained the canonical private reading_policy default. Named fixturefix1 explicitly marks only selected synthetic church public; no application privacy boundary changes. Homepage-only current-foundation read wrapper additionally translates stored Zod failures for both exactCurrent/save to409. Main workflow now asserts409 against an independently updated malformed current foundation head while the old bundle remains valid. Awaiting ORCH rerun of main case only; supplemental need not repeat.

## Final backend validation status

Parent-executed evidence now confirms:

- Initial focused homepage unit batch:5/5 PASS. Affected final snapshot + persisted-integrity unit batch:2/2 PASS (`evidence/unit-integrity-repair.log`).
- Supplemental realPG case PASS in `evidence/integration-g03-refrozen.log`, including actual PNG upload byte-bound replay, protected/unpublished logo behavior, queued cached replay after mid-wait downgrade, revoked reviewer, cross-tenant asset, immutable snapshot and corruption fallback.
- Main realPG workflow PASS after selected synthetic church privacy fixture correction (`evidence/integration-main-public-fixture-repair.log`); includes upgrade/recovery/reapply/backcompat, real forced RLS, exact review, stale brand, atomic canonical activation, restore, concurrency, public canonical DTO and independently corrupted current-foundation409 paths. The six original runtime-boundary cases passed in initial evidence and were not intentionally rerun after success.

All backend implementation remains uncommitted and source frozen. Migration050 LF hash remains `72a8826d54a38efa239bdad0fc9c20c2b63b8fbb1af1f560b59cfd7157d38db8`. Parent owns final static checks/security signoff/browser/release integration. Real pilot admin review/publication remains deferred through completed UI; this handoff does not claim G03 gate completion or production activation.
