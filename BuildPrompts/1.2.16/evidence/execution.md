# Local execution evidence — 2026-11-09 to 2026-11-10

## Changes

- `backend/migrations/033_cowriter_orchestration.sql`: 32-attempt cap, partial status, persisted graph, erase scrub trigger.
- `backend/src/modules/cowriter-orchestration.ts`: typed role/task graph, selected roles, dependency and artifact checks, cycle/duplicate rejection, cancellation/retry helpers.
- Existing study workflow now persists graph transitions at source, plan, calendar, job claim, draft save and KJV reading; requested image work stays explicit as unavailable.
- Planning supports up to 21 dates in three weeks; a broad request can select batch mode and save confirmed drafts together.
- Azure routine deployment is configurable instead of requiring one deployment name.
- Guided Co-Writer shows compact task progress in the conversation, with full steps on demand, and distinguishes partial completion.
- Follow-up requests can add newly needed logical roles to the same graph without duplicating tasks.
- A requested multiple choice quiz is validated against the allowed passage, saved with the study revision, and rendered in the public reader with answer feedback.
- A requested matching activity is validated for distinct pairs and an allowed KJV passage, saved with the study revision, editable before approval, and scored in the public reader.
- Migration 034 stores limited per-draft reference/KJV/source checks under owner RLS; the workflow view reads current publication readiness from the actual aggregate and review state.

## Checks performed

| Check | Result |
|---|---|
| Backend baseline typecheck, unit tests before changes | Passed, 44 tests |
| Backend unit tests after changes | Passed, 47 tests |
| Targeted PostgreSQL study workflow integration | Passed; nine drafts with one confirmation, quiz creation and matching creation |
| Backend/frontend lint | Passed |
| Root typecheck and contract check | Passed |
| Frontend unit tests | Passed, 58 tests including quiz/matching scoring and revision editing |
| Root production build | Passed |
| Full backend integration | Passed, 65 tests against isolated PostgreSQL |
| Selected-study Co-Writer browser E2E | Passed, 1 test. Updated stale selective-adoption label and checkbox steps in the test. |
| Guided workflow browser E2E | Passed, 2 tests after preserving the guided mode and heading; visible task progress and expanded steps checked. |
| Local backend image (`linux/amd64`) | `rooted-backend:orchestration-20261110-2`; `sha256:bbf227b8a5ac533f82d34f7cc02360c7e001c9168768c9a27693b383f8f52c9c` |
| Local frontend image (`linux/amd64`) | `rooted-frontend:orchestration-20261110-2`; `sha256:3ec68a1a0a56b39c5e83d14db90ad620774201a14ad5e02700661913b594b959` |
| Final source typecheck | Passed, 2026-11-10 |
| Final source lint and whitespace check | Passed, 2026-11-10 |
| Full browser E2E | Passed, 27/27, 2026-11-10; full output in `e2e-final.log` |

The first complete browser run passed 25 of 27 tests. The settings test lowered the shared isolated church token allowance to 12,000, so the final two guided workflow tests were rejected by the intended budget guard. The settings fixture now uses 1,000,000 test tokens. This was a test data ordering issue, not evidence of a production allowance change.

The second complete browser run passed 26 of 27 tests, including both guided workflow tests. An older 1.2.9 journey clicked the featured study on the shared church page, which had changed after an earlier test published a newer study. That journey now opens its own verified publication ID. The third complete run passed all 27 tests.

## Limits

The local manager now coordinates the implemented study, research, theology-evidence, activity, image, calendar, review and guarded-publication tools. Deterministic source/KJV/structure checks and model-produced theology artifacts do not certify doctrinal claims or activity answer truth; pastoral review remains mandatory. No Azure resource, paid provider call, member message or production publication was changed by this gate. Model and image transports were fixtures, so live output quality and cost remain unverified.

## 2026-11-12 final local agentic gate

| Command | Result |
|---|---|
| `npm run typecheck` | Passed; payload contracts plus frontend/backend TypeScript |
| `npm run lint` | Passed; frontend, backend and tooling |
| `npm run test:unit` | Passed; 59 frontend, 56 backend, 4 operations |
| `npm run test:integration` | Passed; 66 restricted-PostgreSQL tests |
| `npm run test:e2e` | Passed; 27 Playwright journeys |
| `npm run build` | Passed; optimized Next.js and backend TypeScript/assets |
| `npm run test:capacity` | Drill executed after updating its explicit-reviewer and unique-date fixtures; publication and backup/restore passed without errors, but the 2,000-reader laptop run missed the historical 500 ms read target. This is not recorded as a passing production capacity or live provider result. |

The agentic coverage includes six/nine-study batches, selected revision adoption, approved-study/KJV/theology evidence, passage activity, image generation/edit/attach with a fake provider, multi-study reschedule and conflict isolation, separate review, guarded publication, tenant/actor denial, stale writes, bounded retry/usage, interrupted-worker handling, cancellation, terminal recovery, shared UI status and refresh-resume. External providers remained disabled. Live model/image quality, token cost, latency and production rollback remain Step 11 owner gates.

## Rollback

Disable new batch entry in the UI and restore compatible API/worker/frontend images together. Migration 033 is additive for old code; keep its graph data and do not destructively roll it back. Verify only one active worker revision during release. No production rollout occurred in this pass.
