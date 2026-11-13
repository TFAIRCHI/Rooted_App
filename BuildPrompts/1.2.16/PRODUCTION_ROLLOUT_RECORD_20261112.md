# Study Co-Writer production rollout record — 2026-11-12

## Release identity

| Field | Recorded value |
|---|---|
| Source commit | `6a88b09c7e273f70a2d419260e1e59ebce7c69c1` |
| Release tag | `cowriter-agentic-20261112-1` |
| Registry | `rootedtogethercr-dudpd0aebzeqewa2.azurecr.io` |
| Backend local image ID | `sha256:c132c0072d8c78da54c604281477e138b555063a1b300352e8ba30764f1d4b3b` |
| Frontend local image ID | `sha256:0fa25db0e09992c13e57a185466ae0b1ed3e4964363cb53af397d0de4fb3adad` |
| Backend registry digest | `sha256:78f2bdb6c4ab73b539566f97617f3a59154cb62738d4f41deedddc9c70fd00c6` |
| Frontend registry digest | `sha256:442845cd42ea5eb604ad6b4f8d7966169dbaebda53c5734a40e845b190e166f4` |
| Previous accepted tag | `study-image-20261111-1` |

Both images were built for Linux AMD64 and run as the non-root `node` user. The backend artifact contains migrations 036–040. A local frontend container returned HTTP 200 from `/ai-co-writer` before publication.

## Local release gate

The exact candidate passed root typecheck and lint, 59 frontend unit tests, 56 backend unit/adapter tests, 4 operations tests, 66 restricted-PostgreSQL integrations, 27 Playwright journeys, and backend/frontend production builds. See [execution evidence](evidence/execution.md). The optional 2,000-reader laptop capacity target did not pass and is not represented as a production capacity result.

## Azure rollout

| Component | Result |
|---|---|
| Registry publication | Both immutable tags pushed and their registry digests verified. |
| Migration | `rooted-migrate-9zmhimq` used the new backend image and reported **Succeeded**, 2026-11-13 03:56:49–03:57:22 UTC. |
| API | `rooted-api--cowriter-live-111226`; Healthy, `RunningAtMaxScale`, one replica, zero restarts, 100% traffic. |
| Worker | `rooted-worker--cowriter-live-111226`; Healthy, `RunningAtMaxScale`, one replica, zero restarts. The superseded worker deprovisioned and exactly one consumer remains. |
| Frontend | `rooted-frontend-centralus--cowriter-agentic-111226`; Healthy, Running, one replica, 100% traffic. |
| Feature flag | `STUDY_COWRITER_MANAGER_ENABLED=true` read back on API and worker. |
| Public smoke | `/`, `/ai-co-writer`, and `/api/v1/auth/options` returned HTTP 200. Auth flags were `localIssuer:false`, `demoLogin:false`, `accessBasedLogin:true`. |
| Access boundary | An unauthenticated manager workflow request returned HTTP 401. |
| System events | New API/worker containers started normally; no failed/degraded event was observed during rollout. |

The current runtime therefore contains the agentic Co-Writer implementation. This is stronger than the earlier image-only release, but it is not yet a completed Step 11 acceptance because the signed-in, paid-provider and human-review observations below cannot be manufactured from an unauthenticated deployment session.

## Remaining owner acceptance — required before Step 11 is complete

The first selected-study attempt failed this gate: it returned ordinary advisory chat, displayed no executing manager plan, and saved nothing. That result is not accepted evidence. The routing/persistence defect and corrective deployment are recorded in [SELECTED_STUDY_CORRECTION_20261113.md](SELECTED_STUDY_CORRECTION_20261113.md). Repeat the same selected-study request on the corrective release before proceeding with the remainder of this checklist.

Use the signed-in contributor UI at `https://rooted-together.com`. Keep the first run private and use reviewed source material.

1. Open **Create a Study → AI Co-Writer** and submit one broad request for six sermon-grounded studies that also asks for one supported activity and one image candidate. Confirm the visible plan chooses relevant specialists without asking you to select agents.
2. Let the worker finish. Refresh once during the run and confirm status resumes. Open at least one saved-study link and verify the exact draft/revision, dates, source evidence, KJV text, theological-review flag, activity answer and image preview.
3. Record the workflow/request ID and the saved study/revision IDs. In Azure, record the routine-model calls, input/output tokens, elapsed time, 429/filter behavior, image calls and estimated cost for this run.
4. Have an eligible pastor review the current exact revision through the normal separate account/session. Request review through the Co-Writer, approve separately, and use an authorized publisher to explicitly confirm publication. Record the review request, approval and publication IDs and verify member rendering.
5. Start a harmless second private draft task, restart the worker once, and confirm the persisted task resumes without a duplicate provider submission. Do not blindly retry a `submission_unknown` task.
6. Perform the rollback drill after no task is in flight: set `STUDY_COWRITER_MANAGER_ENABLED=false` on API and worker, verify a new manager request is unavailable while existing content remains readable, then restore `true` only if the pilot is accepted.

Add the observed IDs/results below. Do not paste secrets, tokens or source material.

| Evidence | Owner result |
|---|---|
| Broad workflow/request ID | Pending |
| Saved study/revision IDs | Pending |
| Plan and refresh-resume | Pending |
| Model/image usage, latency and cost | Pending |
| Pastor quality decision | Pending |
| Review request / approval / publication IDs | Pending |
| Member rendering | Pending |
| Worker restart and duplicate-suppression result | Pending |
| Flag-off / restore rollback result | Pending |

## Immediate rollback

If the live pilot shows unsafe output or operational errors, first set `STUDY_COWRITER_MANAGER_ENABLED=false` on both `rooted-api` and `rooted-worker`. Wait for the worker cutover to return to exactly one consumer. The retained compatible images and previous accepted tag are recorded above; migrations 036–040 are additive and should remain in place. Do not restore the production database or resubmit unknown paid-provider work as a first response.
