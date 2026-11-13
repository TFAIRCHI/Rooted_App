# Selected-study manager correction — 2026-11-13

## Production acceptance finding

The first signed-in selected-study pilot did **not** satisfy the agentic acceptance contract. The selected-study composer classified “create a study” as ordinary chat because its draft routing recognized only edit/rewrite verbs. The request therefore bypassed the durable manager, returned advisory prose, displayed no executing specialist plan, and saved no revision.

## Corrective behavior

- Broad selected-study requests now create a durable `/study-workflows/chat` run immediately and open that run in the shared manager surface.
- The workflow stores the exact selected content ID and authorizes only that editable, assigned draft.
- The manager uses `revise_study` for the selected target and binds activity, visual, readiness, and review work to the same target.
- Planning is forced to the selected study's existing date. Commit creates a new content revision in the existing slot rather than a duplicate slot.
- The saved revision is read back through the workflow review record. Requested image work is queued only after the revision exists and remains private until alt text and attachment are confirmed.
- Source review, generation confirmation, pastoral review, approval, and publication remain explicit human gates.

## Acceptance evidence

The isolated PostgreSQL acceptance test starts from a real saved study, launches the broad manager request with Romans 1:6, and verifies the persisted manager plan targets the selected study; the plan has one day on the existing slot date; the slot count does not change; the selected aggregate receives a new revision grounded in Romans 1:6; the requested passage activity is saved; and the visual task is persisted against the selected content ID.

The corrective candidate passed contract verification, TypeScript, lint, 60 frontend unit tests, 56 backend unit/adapter tests, 4 operations tests, all 66 isolated PostgreSQL integration tests, and both production builds.

## Corrective rollout

| Item | Result |
|---|---|
| Backend source | `3ef426f` |
| Frontend handoff source | `49fe104` |
| Backend image | `cowriter-selected-20261113-1`, digest `sha256:29ad26bf61cd683177e7152d1235e20213c1997f9bc97b5dca253ebf395a4640` |
| Frontend image | `cowriter-selected-20261113-2`, digest `sha256:7952ffa631618c40d38e4fe9ffd5035732916bc5b4cd71bfb30c2f22c34e5879` |
| Migration | `041_selected_study_workflows.sql`; execution `rooted-migrate-dp1u5x1` succeeded 2026-11-13 15:33:56–15:34:22 UTC |
| API | `rooted-api--selected-111326`, healthy, one replica, 100% traffic |
| Worker | `rooted-worker--selected-111326`, healthy, exactly one active replica |
| Frontend | `rooted-frontend-centralus--selected2-111326`, healthy, one replica, 100% traffic |
| Public smoke | `/`, `/ai-co-writer`, and `/api/v1/auth/options` returned HTTP 200; production auth flags remained unchanged |

## Remaining owner observation

Repeat the same selected November 14 request. One click on **Send** should open the shared managed conversation for the persisted run. The interface should show the specialist plan and live statuses before content generation. After the required source and direction confirmations, generation should revise the existing November 14 draft. The image should appear as a private candidate requiring review and alt text before attachment. Record the workflow and revision IDs in the production rollout record.

## Live invalid-plan finding and recovery

The first run on the corrective route reached the durable workflow but the routine model returned an invalid or unauthorized manager plan. The server correctly stopped before any write. The displayed visual failure was also a retained legacy marker from when image execution was not connected.

Recovery source `993106a` adds a server-scoped fallback only for durable selected-study writing. If the model's proposal is invalid or omits an explicitly requested selected-study action, the fallback may reference only the server-supplied selected study and reviewed source. It cannot publish, move, delete, add targets, or expand permissions. It selects source/study reads, Scripture verification, theology review, selected revision, requested activity, readiness, requested image, and attachment dependencies. Retry also converts the obsolete visual capability marker back to queued.

Backend image `cowriter-selected-20261113-3`, registry digest `sha256:4779697c07e961ffa7b7c6ba3fe38c2bb8116056a62835d8f782a26a0e6ad034`, is deployed to healthy revisions `rooted-api--selected3-111326` and `rooted-worker--selected3-111326`. The superseded worker was deactivated and exactly one worker replica remains. The recovery passed 58 backend unit/adapter tests plus the selected Co-Writer and durable workflow PostgreSQL integrations; the earlier complete gate remained green except for the legacy selected-composer fixture, which was then corrected by limiting fallback use to the durable workflow and passed on rerun.
