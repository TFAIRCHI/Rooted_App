# Co-Writer worker alignment — independent deployment/source review r2

**APPROVE the inspected existing candidate image for the narrowly scoped worker image alignment in WORKER-COMPATIBILITY-r2.md. No blocking code defect found.** ORCH must give separate worker GO; RELEASE owns preservation checks and deployment evidence. This is not broad gate approval, production smoke approval, or confirmation that the owner's workflow succeeded.

This addendum supersedes r1's unchanged-worker restriction only for the evidenced compatibility repair. No application source, test, build, cloud, provider, database, or production content mutation was performed by this reviewer. Only this report was written. Local read-only, network-disabled disposable containers ran Node filesystem/hash inspection code with the application entrypoint overridden; no application worker, regression test, provider adapter, or persistence operation was executed.

## Exact artifacts and independent inspection

Read the r2 packet, release compiled manifests/diff, wire-check source and old/candidate results, current worker/contract source, and prior G02 r3 SECURITY review. Independently read actual compiled bytes from both local immutable images and inspected all seven changed compiled modules. Independently matched all 76 old and all 83 candidate compiled manifest hashes to actual image bytes. Manifest comparison confirms seven changed paths, seven added paths, zero removed paths.

- Old local image `sha256:7973bca55f44a3c986612b9a2347ee897ecb6c0eb46bfde5fa095f779b168629`; actual local RepoDigest `rootedtogethercr-dudpd0aebzeqewa2.azurecr.io/rooted-backend@sha256:54e8e4edbb385d3ac62f42126e2d05c38544f22cb5ad9c7d48ff9a2f48c0382c`.
- Candidate local image `sha256:2a428ae27b6ca371dd8ed2edb00baa3d7992bbc556797d971de820c315a3f018`; actual local RepoDigest `rootedtogethercr-dudpd0aebzeqewa2.azurecr.io/rooted-backend@sha256:bff5443679c4270dfa51848eaf75c35eae23978c9395328a0c6f7b42705b0ec2`. Packet associates this accepted image with source `bf8380abdfe3f9ef063920c25ee46461cdc29f53`; this review did not rebuild it.

## Changed modules and worker impact

| Changed compiled path | Inspected effect |
| --- | --- |
| `dist/src/integrations/study-workflow.js` | Removes null only for previously optional content fields blocks/audience/distribution/quiz/matching and nested block quiz/matching, then runs the existing completeDaySchema and date/source/reference/evidence/quiz/matching validation. Unknown properties are preserved for strict rejection; required nulls are not removed. Union schema recursion now constrains anyOf/oneOf descendants. Provider request shape, timeout, output limit, usage accounting, and generation flow otherwise unchanged. |
| `dist/contracts/study-workflow.js` | Adds nullable strict Azure wire representations for optional draft content fields; persisted/manual completeDaySchema remains unchanged. No approval or publication behavior is added. |
| `dist/src/infrastructure/config.js` | Adds fail-closed member V2 flag and UUID pilot-list parsing/returned settings. Existing provider, authentication, database, and budget configuration expressions are unchanged. Existing worker environment must be preserved during promotion. |
| `dist/src/infrastructure/database.js` | Readiness additionally demands existing G02/G03 tables. Runtime role/ownership safeguards and transaction/tenant behavior remain unchanged. No migration runner is added. |
| `dist/src/api/commands.js` | Adds optional authority callback after the idempotency advisory lock, including cached replays. Existing worker-imported callers retain their current arguments/behavior; no queue-claim or deduplication weakening. |
| `dist/src/auth/continuation.js` | Adds `/admin/design-preview` to accepted local continuation destinations; existing validation remains. This does not grant access or register a worker HTTP route. |
| `dist/src/app.js` | Adds existing protected preview/homepage route registrations. Worker does not import app.js or invoke its server setup. |

The complete worker entrypoint, publication worker, study-workflows module, workflow-runtime, ai adapter, KJV resolver and corpus are byte-identical across inspected artifacts. Other provider/ingestion/storage adapters, job and lifecycle modules are unchanged in the complete manifests. The worker still starts with runtime role/schema assertion, retains its signal handling/iteration order, and uses the same queue transaction, FOR UPDATE SKIP LOCKED claim logic, confirmation/version/source checks, reservations and draft-save flow. There is no newly introduced automatic approval/publication path.

Current source SHA-256 values for `backend/contracts/study-workflow.ts` (`4a779eb312f795f842f94a26785af6600950fb3e18415aaea14a51e310ba8039`) and `backend/src/integrations/study-workflow.ts` (`42d3cdff743461d8b3e7ccc33e658aeeab08ad772e74b5a43c07fefb8557a403`) exactly match the G02 r3 reviewed source values. The compiled nullable repair therefore carries existing reviewed code rather than a new source implementation.

## Added modules: precise reachability

Static relative-import traversal from `dist/src/workers/worker.js` reaches 52 manifest modules. Two added modules are imported transitively: `dist/src/modules/member-v2-configuration.js` through config.js and `dist/contracts/member-v2.js` through that module. Their top-level behavior defines schemas/constants/functions; config calls the pure deployment-flag parser. V2 draft-save/read functions are not invoked by the worker. This adds no route, provider operation, database write or feature activation during worker import.

The other five additions are outside that worker import closure: `dist/src/api/design-preview-routes.js`, `dist/src/api/member-v2-homepage-routes.js`, `dist/src/modules/member-v2-homepage.js`, `dist/src/modules/member-v2-private.js`, `dist/contracts/member-v2-homepage.js`. Thus a blanket statement that all seven added modules are unimported by the worker would be inaccurate.

Actual old image contains 48 SQL migration assets; candidate contains 50. All 48 shared hashes are identical. Candidate adds already deployed `049_member_v2_foundation.sql` (`3ec88fdb2731634185eb6bd2edc41ef193232325f915491c51bb8dda08d15bb8`) and `050_member_v2_homepage.sql` (`72a8826d54a38efa239bdad0fc9c20c2b63b8fbb1af1f560b59cfd7157d38db8`). Worker entrypoint runs no migration; r2 authorizes none. Production schema readiness remains a RELEASE preflight obligation.

## Evidence and approval boundary

The synthetic check source imports only validateCompleteDay and presents the same otherwise valid day with five nullable optional content fields. Recorded old result rejects exactly those five paths; candidate result accepts. Its source contains no provider/persistence calls. These supplied execution results and parent-reported four strict-wire regressions/stage three-draft flow support the causal repair, but were not rerun by this reviewer. Malformed or unknown output still encounters strict schema validation followed by existing contextual checks.

Evidence file SHA-256:

| Release file | SHA-256 |
| --- | --- |
| `worker-deployment-diff.json` | `8cfef17065c51efa90270d5a8896e3bf6ef3fa429acd84cda38f2b4eeb4c6645` |
| `worker-old-compiled-hashes.json` | `2b4ce741ce1fe5d83c31cba6b716d67cbb9a3126e3f2e02a7fce50c6627394ee` |
| `candidate-compiled-hashes.json` | `bc23d8a27a58d79ab9d15e5a8b8a6b11c83a9f19b7ced557492cd1af2ecc01a3` |
| `check-worker-wire.mjs` | `48aeb81f5830489e1cd692c88483b93e01e817fdd058a3dff639c8ed819cb3f2` |
| `worker-wire-old.json` | `fee37454ac3764c84187b9395b00c5369c440316a8907ae8df5f8c815e7bc2e1` |
| `worker-wire-candidate.json` | `1377a6343cb41a838a3ed818b983d44226a630118139a2cb3f8f309528618002` |

Approval covers only swapping the existing worker image to the exact candidate above with a new revision suffix. Preserve the existing `node dist/src/workers/worker.js` command, args, environment/secret references, provider settings, identities, resources, scaling and budgets. RELEASE must establish preservation, health/latestReady, actual replica/image and absence of new iteration failures and record the prior-image rollback target. No live retry, content creation, session/role/grant change, migration, or paid provider invocation is part of this approval. API/frontend/homepage state must remain preserved. The actual owner retry remains pending unless directly observed.
