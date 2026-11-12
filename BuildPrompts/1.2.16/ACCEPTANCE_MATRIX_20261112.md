# Master-prompt journey and authorization matrix — 2026-11-12

Source: `PromptDoc/Study_CoWriter_MultiAgent_Codex_Master_Prompt.txt`, section 14. This is the Step 1 acceptance contract for [the completion plan](COMPLETION_PLAN_20261112.md). “Partial” means some service exists, not that the one-request Co-Writer journey is accepted.

| # | Required journey | Current evidence | Missing acceptance |
|---|---|---|---|
| 1 | Build six sermon-grounded studies and save drafts | Guided workflow can save confirmed multi-day drafts; isolated PostgreSQL test saves nine. | One manager request with verified source citations, dynamic roles and actual saved IDs in one result. |
| 2 | Rewrite Wednesday for younger readers and update questions | Selected-study Co-Writer proposes fields for manual adoption. | Manager dispatches authorized selected-study edits and activity update, then verifies revision and diff. |
| 3 | Research John 6:68, reconcile theology and revise lesson | KJV allowlist and source-bound deterministic checks. | Approved material retrieval, cited claim review, doctrinal uncertainty handling and persisted revised lesson. |
| 4 | Replace illustration and attach image | Separate editor image generation works in owner pilot; asset task and attach APIs exist. | Co-Writer visual specialist runs image task, presents candidate, and attaches chosen version to an authorized draft. |
| 5 | Create interactive review activity | Quiz/matching schemas, editor/member scoring and workflow fixture tests. | Manager chooses supported activity, validates answer truth with human hold when uncertain, and verifies saved/rendered revision. |
| 6 | Reschedule Wednesday and Friday | Single selected-study move action and calendar conflict checks. | One manager request coordinates both authorized moves, predicts approval impact, and reads back both dates. |
| 7 | Create three-week Mon/Wed/Fri 8 AM series | Nine-day local workflow integration covers the batch; church-local time validation exists. | Live one-request quality/latency/cost pilot with grounded studies, manager artifacts, and saved date/series verification. |
| 8 | Prepare everything for publication | Workflow view reads readiness; existing study UI handles approval/publish separately. | Co-Writer creates approval request or reports the exact missing gate; guarded publication only after current human approval. |
| 9 | Deny cross-church access | Existing tenant RLS/integration tests and image isolation tests. | Every new manager tool and shared context path passes foreign-tenant denial and no-leak tests. |
| 10 | Survive provider/image/schedule/network/browser/worker/concurrency faults | Existing jobs, retries, cancellation, status and isolated tests cover subsets. | Combined manager E2E faults, refresh/resume, unknown submission, idempotent retry and partial-result evidence. |
| 11 | Avoid unnecessary specialists for simple change | Current graph uses keyword roles and limited graph tests. | Manager plan tests verify selective invocation, non-invocation counts, and bounded replan. |
| 12 | Prevent runaway usage/spend | Existing token budgets and 3-task/month image pilot cap. | Per-run manager call/round/token/deadline caps, image cost accounting and live pilot usage report. |

## Trusted authority and action levels

- **Read:** require current church membership and service-specific capability; tenant and actor are derived from the authenticated session, not the model plan.
- **Draft or image proposal:** permitted only to the assigned editor for that study and current revision; idempotency and audit required. An image candidate is not a published or attached asset.
- **Calendar write:** require `series:manage`, current slot version and conflict/DST validation; moving a study renews relevant approval state.
- **Approval request:** uses the existing review service and assigned reviewer rules. The manager cannot approve on behalf of a human.
- **Publish or notify:** call existing guarded domain services only after exact current approval and explicit role-appropriate authorization; no general “prepare” request silently publishes or sends a message.
- **Cloud resources and model calls:** local tests use fixtures; production configuration and billable inference stay behind the existing owner-operated rollout and feature settings.

## Baseline

Source at start of this plan: `717fcaf`. Local PostgreSQL 17.2 is running on port 54329. `npm run typecheck`, `npm run lint`, and `npm run test:unit` passed on 2026-11-12: 58 frontend unit, 51 backend unit/adapter, and 4 operations tests. The prior image release had 66 backend integration passes, but those do not cover the missing one-request journeys above.
