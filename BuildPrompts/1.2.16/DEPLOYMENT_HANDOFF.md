# 1.2.16 agentic Co-Writer deployment handoff

## Release boundary

The source candidate has completed the local Step 10 gate. It is not a production release until Tyler performs the owner-controlled ACR and Azure Container Apps actions below and records the live acceptance. Follow the existing [manual Azure process](../../deploy/azure/ci-cd-process.md). Use a new immutable tag; do not overwrite `study-image-20261111-1`.

The backend image must be shared by the migration job, API and worker. Deploy the matching frontend image. Preserve all current secrets, managed identities, virtual-network/storage settings, ingress, health probes, resource allocation and scale settings. Keep exactly one worker replica/consumer.

## Candidate contents

- Additive migrations `036_cowriter_manager_plan.sql` through `040_cowriter_request_manager.sql`; prior image migration 035 remains required.
- New backend flag `STUDY_COWRITER_MANAGER_ENABLED`; it defaults off.
- Existing image settings remain as recorded in [the image rollout](../../deploy/azure/study-image-rollout-20261111.md). Do not change the verified image endpoint from its resource-root form.
- No new Azure resource or new secret is required.

## Owner deployment sequence

1. Record the current accepted API, worker and frontend revision names, image tags/digests, traffic, replica counts and manager flag state. These are the rollback targets.
2. From the committed candidate, choose a unique tag such as `cowriter-agentic-20261112-1`, build the backend/frontend Linux AMD64 images with the existing production build arguments, push both to the existing ACR, and record registry digests.
3. Run `rooted-migrate` once with the new backend image and existing migration command. Require **Succeeded** and confirm migrations 036, 037, 038, 039 and 040 are recorded.
4. Create a new API revision using the backend tag. Initially leave `STUDY_COWRITER_MANAGER_ENABLED=false`. Preserve Blob Reader identity and all current settings. Require Running, one healthy replica, intended traffic and `/health/ready` HTTP 200 with current schema and tenant isolation.
5. Create a new worker revision using the same backend tag and existing worker command. Initially leave the manager flag false. Preserve Blob Contributor identity and image-provider secret reference. Deactivate the prior worker only when the new revision is healthy; verify exactly one active consumer.
6. Create the matching frontend revision, preserve `BACKEND_URL=http://rooted-api` and `ROOTED_PUBLIC_ORIGIN=https://rooted-together.com`, then verify sign-in, Create a Study and existing editor/image behavior.
7. Set `STUDY_COWRITER_MANAGER_ENABLED=true` on both API and worker in new revisions. Do not broaden `EXTERNAL_SERVICES_ENABLED`, image limits, token budgets or network access.

## Live pilot and acceptance

Use a nonpublic pilot series in the intended church with a reviewed sermon outline and pastor-approved teaching profile.

1. Contributor submits one broad request for six grounded studies including research, a supported activity and an image candidate. Confirm the visible specialist plan is selective, status survives refresh and exact saved study/revision IDs open correctly.
2. Record routine-model calls, input/output tokens, elapsed time, 429/filter behavior, image calls and estimated cost. Stop if the existing church budget or image cap is approached.
3. Review source citations, KJV text, theological flags, age/audience fit, quiz answer, dates and image rights/quality. Edit or reject unsafe/weak output; do not treat model output as pastoral approval.
4. Test one image edit and reviewed attachment. Confirm the Blob object remains private and the new draft revision renews approval.
5. Request review through the Co-Writer. A separate eligible pastor approves the exact current revision. An authorized publisher then explicitly confirms publication. Record the review request, approval, publication ID and member rendering.
6. Start a harmless second draft task, restart the worker once, and confirm submitted-unknown work is not automatically duplicated. Cancel or explicitly retry only after checking usage.
7. Exercise rollback: turn the manager flag off, verify new manager work is refused/uses the legacy-safe path, then restore it only if the pilot remains accepted. Record the result.

Step 11 is complete only after these observations are added to this folder and the completion plan is updated.

## 2026-11-12 deployment status

The build, registry publication, migrations and runtime cutover in this handoff have been completed. The exact source, digests, migration execution, healthy revision names and remaining signed-in acceptance are recorded in [the production rollout record](PRODUCTION_ROLLOUT_RECORD_20261112.md). Do not repeat the deployment sequence or create additional worker revisions before checking that record and confirming no task is in flight.

**Unreleased follow-up:** the local explicit-requested-date correction is documented in [DATE_REQUEST_ROUTING_FIX_20261113.md](DATE_REQUEST_ROUTING_FIX_20261113.md). Include that source in a new immutable candidate build before calling the November 14/15 acceptance complete. The correction currently has no deployed digest or revision; retain the existing production revisions as rollback targets and follow the owner-operated sequence above.

## Rollback

First set `STUDY_COWRITER_MANAGER_ENABLED=false` on API and worker to stop new manager jobs. Wait for, cancel or reconcile in-flight jobs; never blindly resubmit `submission_unknown` inference or image work. If needed, route API/frontend to the recorded compatible revisions and restore the recorded worker image with exactly one consumer. Keep additive migrations 036–040 and their data. Recheck `/health/ready`, existing draft read, image preview, approval and publication guards. Database restore is not the first rollback response.
