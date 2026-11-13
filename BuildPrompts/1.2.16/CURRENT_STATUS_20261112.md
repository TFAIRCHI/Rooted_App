# Study Co-Writer target status — 2026-11-12

**Verdict: local implementation is complete and the agentic candidate is deployed; signed-in production acceptance is not.** Rooted-together.com now runs the new backend/API/worker/frontend images, migrations 036–040 and `STUDY_COWRITER_MANAGER_ENABLED=true`. The remaining gate is one owner-observed broad request with real provider usage, pastoral review/publication, restart recovery and flag rollback as recorded in the [production rollout record](PRODUCTION_ROLLOUT_RECORD_20261112.md).

| Target capability | Candidate evidence | Production gate |
|---|---|---|
| One Co-Writer experience | Guided and selected-study entry paths use the same persisted specialist-plan/status component, with preview/diff, deep links, approvals, retry/cancel and refresh-resume. | Frontend is deployed; verify both signed-in entry paths on the real domain. |
| Magentic-style manager | Structured model plan, allowlisted dynamic specialists, PostgreSQL dependency ledger, bounded rounds/stalls/attempts, typed tools and verified synthesis. | Manager flag is enabled; inspect one live plan from a broad request. |
| Research/theology/Scripture | Reviewed source, same-church approved studies, pinned KJV and teaching-profile hash feed explicit pastoral-review artifacts. | Pastor evaluates live synthesis quality; the model never self-approves doctrine. |
| Curriculum/activity/calendar | Six/nine-study batches, selected rewrite, passage quiz and coordinated moves persist exact revisions and isolate conflicts. | Run the controlled broad request and inspect saved IDs/dates. |
| Visual specialist | Co-Writer generate/edit uses the existing private Blob/image worker and attaches only a reviewed candidate through a new revision. | Authorize one paid live edit/attach and record provider/storage usage. |
| Review/publication | Exact readiness, separate reviewer request and explicit current-approval publication are guarded, audited and replay-safe. | Separate pastor and publisher complete the pilot handoff. |
| Durability/security | Unknown inference is not auto-resubmitted; terminal image recovery, stale writes, tenant/actor denial, quota and partial results pass. | Observe one worker restart/rollback drill and monitor errors/cost. |

## Local gate

On 2026-11-12 the candidate passed root typecheck/contracts, lint, 59 frontend unit tests, 56 backend unit tests, 4 operations unit tests, 66 isolated PostgreSQL integration tests, 27 Playwright journeys, and both production builds. External services were disabled; provider calls used fixtures. The optional 2,000-reader whole-app laptop drill completed publication and backup/restore but missed its historical 500 ms read target, so it is not claimed as live provider latency evidence.

## Remaining action

Follow the signed-in acceptance section of [the production rollout record](PRODUCTION_ROLLOUT_RECORD_20261112.md). The deployment and unauthenticated smoke tests are complete. Step 11 now requires Tyler's contributor/pastor sessions and authorization for the paid live pilot; the site no longer runs the previous Co-Writer image.
