# 1.2.16 deployment handoff

## Release boundary

This source is a local deployment candidate for the study workflow, quiz and matching activities, reference-check, and readiness features. It is **not accepted for production** until the account-specific and content-quality gates below pass. Azure image generation/editing remains unavailable in the product; no image deployment is assumed. This handoff does not authorize a cloud change or paid provisioning.

Use the existing [manual Azure process](../../deploy/azure/ci-cd-process.md). Tyler performs Azure Portal changes. Build and registry push are separate operations; do not reuse or overwrite a prior accepted image tag.

## Source and image scope

- Backend API and worker must use the same 1.2.16 backend image. The frontend must use the corresponding generated payload contract.
- The local `linux/amd64` build produced `rooted-backend:orchestration-20261110-2` (`sha256:bbf227b8a5ac533f82d34f7cc02360c7e001c9168768c9a27693b383f8f52c9c`) and `rooted-frontend:orchestration-20261110-2` (`sha256:3ec68a1a0a56b39c5e83d14db90ad620774201a14ad5e02700661913b594b959`). These are local image IDs, not registry digests. The frontend image was built with `BACKEND_URL=http://rooted-api` and `ROOTED_PUBLIC_ORIGIN=https://rooted-together.com`; verify both against the target Container App environment before registry push.
- Apply migrations **033** and **034** before activating the new API/worker. Both are additive. Migration 034 creates a tenant and actor isolated review table. Keep the prior image revisions for rollback.
- New optional environment variable: `AZURE_OPENAI_ROUTINE_DEPLOYMENT`. It falls back to the existing `AZURE_OPENAI_DEPLOYMENT`. Keep the current verified deployment name if no alternative has been approved. Do not set an unverified advanced or image deployment.
- Preserve existing `EXTERNAL_SERVICES_ENABLED`, `STUDY_COWRITER_ENABLED`, credentials, runtime database role, worker command, ingress, identity, and scale settings. No new cloud resource is required for the local candidate.

## Local release checks

From this exact source snapshot, require `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run test:integration`, `npm run build`, and `npm run test:e2e` against isolated local test data. Record the source revision or a source snapshot ID, test exit codes, local image IDs, and registry digests. A local Docker build does not prove a registry push or Portal revision exists.

## Production gates requiring owner evidence

1. Record the current Portal inventory: deployed routine model and quota, Foundry region, image generation/editing availability, existing storage, active API/worker/frontend revisions, worker replica count, and monitoring. Redact secrets. Confirm the current routine deployment works with this app's Responses JSON schema and conservatively budget a nine-day test.
2. Run reviewed quality cases with an approved doctrinal statement and pastor/reviewer. The new deterministic checks verify reference allowlists, full KJV text, required fields, quiz structure, and provenance binding. They do **not** certify theological claims or quiz answer truth.
3. Check actual provider responses, latency, token use, 429 behavior, and content filtering for single-day and nine-day runs in a nonproduction church. Do not infer live quality from the fixture transport.
4. Confirm migration success and `/health/ready` on the new API revision. Cut over one worker consumer at a time. Verify no duplicate worker revisions are active.
5. In fresh contributor and member sessions, verify tenant isolation, quiz rendering/scoring, one reviewed series, draft links and dates, reference-check report, approval request/decision through the existing study UI, publication only after approval, and member visibility. Record the actual published ID only after the guarded service succeeds.

## Rollback

Stop new Co-Writer tasks, wait for or safely cancel in-flight jobs, then restore compatible API/worker/frontend images together. Keep migrations 033/034 and their data; do not run a destructive down migration as first response. Cut the worker back to exactly one active consumer. Recheck `/health/ready`, existing draft read, and approval/publication guards. An old frontend may ignore the optional `quiz` field; a prior backend should be tested against the additive schema before production rollback is relied on.

## Open feature scope

The general manager still does not execute image generation/editing or cross-feature publishing commands. The current publication handoff reports stored readiness and links to the existing approval UI; it does not create an approval request automatically. Production release of the **full master-prompt outcome** remains blocked on these capabilities and the owner evidence above.
