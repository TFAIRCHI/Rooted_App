# Master-prompt journey and authorization matrix — 2026-11-12

Source: `PromptDoc/Study_CoWriter_MultiAgent_Codex_Master_Prompt.txt`, section 14. This is the Step 1 acceptance contract for [the completion plan](COMPLETION_PLAN_20261112.md). “Partial” means some service exists, not that the one-request Co-Writer journey is accepted.

| # | Required journey | Local acceptance evidence | Remaining production evidence |
|---|---|---|---|
| 1 | Build six sermon-grounded studies and save drafts | Manager fixture persists six unique study revisions; nine-study/three-week fixture also passes with source, KJV, theology and plan artifacts. | Run one reviewed six-study request on the deployed routine model and inspect quality, IDs and usage. |
| 2 | Rewrite Wednesday for younger readers and update questions | Selected-study manager checkpoints source/Scripture/theology; exact-revision adoption creates the new revision and shared UI shows the diff/plan. | Review one deployed rewrite for age fit and pastoral quality. |
| 3 | Research John 6:68, reconcile theology and revise lesson | Tenant-scoped approved-study retrieval, KJV artifact and theology artifact bind source/profile/revisions and retain pastoral-review flags. | Pastor evaluates one live model synthesis; no local fixture certifies doctrine. |
| 4 | Replace illustration and attach image | Fake-provider integration proves parent-linked edit, private preview and reviewed exact-revision attachment; failure/cancel recovery pass. | Run one paid deployed edit/attach and inspect Blob/provider usage. |
| 5 | Create interactive review activity | Manager creates a passage-derived quiz revision; schema, answer index, editor and public scoring tests pass. | Human checks live activity pedagogy and answer truth. |
| 6 | Reschedule Wednesday and Friday | One request moves two studies, reads back new revisions/dates, renews approval and isolates a sibling conflict. | Confirm deployed calendar display after a controlled two-move request. |
| 7 | Create three-week Mon/Wed/Fri 8 AM series | Nine unique drafts persist with church-local dates and verified artifacts. | Live quality/latency/token pilot remains Step 11. |
| 8 | Prepare everything for publication | Exact readiness and reviewer selection create the existing request; separate human approval is required before explicit replay-safe manager publication. | Pastor and publisher execute the deployed handoff once. |
| 9 | Deny cross-church access | RLS suite and manager research/theology/image/write tests deny foreign tenant and changed actor/authority access. | Production smoke uses only the designated pilot church; no destructive cross-tenant probe. |
| 10 | Survive provider/image/schedule/network/browser/worker/concurrency faults | Unknown submission is not retried, image terminal recovery is idempotent, partial moves survive, stale writes fail, refresh resumes, retry/stall caps hold, and all 66 integration plus 27 browser tests pass. | Observe one controlled worker restart/rollback in production. |
| 11 | Avoid unnecessary specialists for simple change | Planner unit tests prove narrow readiness versus broad specialist selection, validate dependencies and reject invalid/cyclic plans. | Inspect the live plan for the pilot request. |
| 12 | Prevent runaway usage/spend | Per-call reservation, monthly/daily token limits, 12-round/3-stall/32-attempt caps and image monthly/rate gates pass locally. | Record actual live tokens, image calls, latency and cost; keep pilot limits low. |

## Trusted authority and action levels

- **Read:** require current church membership and service-specific capability; tenant and actor are derived from the authenticated session, not the model plan.
- **Draft or image proposal:** permitted only to the assigned editor for that study and current revision; idempotency and audit required. An image candidate is not a published or attached asset.
- **Calendar write:** require `series:manage`, current slot version and conflict/DST validation; moving a study renews relevant approval state.
- **Approval request:** uses the existing review service and assigned reviewer rules. The manager cannot approve on behalf of a human.
- **Publish or notify:** call existing guarded domain services only after exact current approval and explicit role-appropriate authorization; no general “prepare” request silently publishes or sends a message.
- **Cloud resources and model calls:** local tests use fixtures; production configuration and billable inference stay behind the existing owner-operated rollout and feature settings.

## Baseline

Source at start of this plan: `717fcaf`. The Step 10 candidate passed `npm run typecheck`, `npm run lint`, `npm run test:unit` (59 frontend, 56 backend, 4 operations), `npm run test:integration` (66), `npm run test:e2e` (27) and `npm run build` on 2026-11-12. External providers were disabled and model/image transports were fixtures. The repaired optional capacity drill completed publication and restore/recovery without errors, but the 2,000-reader laptop run missed its historical 500 ms read target; that whole-application infrastructure target is recorded separately and is not represented as a Co-Writer provider result.
