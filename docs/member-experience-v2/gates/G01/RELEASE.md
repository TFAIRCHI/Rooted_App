# G01.1 protected gallery release

Source: b272c0ca4b357ce4db4753b668e7a26544e83600. Version v2-g01-gallery-20261127-1; API metadata g01-preview-1; gallery/manifest G01.1. Owner approved protected-preview destination and exact platform principal during G00; this is not owner approval of new designs.

Target: existing production protected preview only, https://rooted-together.com/admin/design-preview. Existing immutable-subject allowlist/fresh MFA unchanged; exactly one platform subject binding. No member module activated, no tenant flags/schema/worker/provider changes, no resources provisioned and no real church records/scores/messages/schedules written.

Existing mechanism executed: Linux amd64 Dockerfile targets backend/frontend; versioned Docker tags and push to existing ACR; Azure Container Apps image updates by immutable registry digest, API first, then healthy/API confirmation, then frontend. No secret/configuration value changed or exposed.

| Component | Immutable registry manifest | Actual revision | Verified state |
|---|---|---|---|
| API | sha256:4775931534de01ca6feec88ce02b37e7ed7222b58614df88a4b83c814ba89568 | rooted-api--v2-g01-gallery-1127 | Healthy, one replica, latestReady,100% traffic |
| Frontend | sha256:cbca138e8a14e94268097e644f53f27967b29d834e308bdca16634d3837997f6 | rooted-frontend-centralus--v2-g01-gallery-1127 | Healthy, one replica, latestReady,100% traffic |

Local image IDs (not registry digests): backend75a40f3938075d46347e05c83271c80af3e24f240483e16e776b6050d6753237; frontendb7044de1b9ab27d0cbb084a72341c52cbbad9ccc3d261774380ad8281e4e0be4. Existing Node24.11.1 base/dependency lock unchanged. Build/push/rollout ran November27UTC after source work began November26UTC; final report timestamp in completion.json. All commands succeeded; no rollback invoked.

Preflight: EVIDENCE.md, own game HANDOFFs, independent VISUAL-QA/SECURITY reports; three backend tests, contracts/typecheck/lint/build, actual Docker14-case cross-module walkthrough, six required example scores and six edited playable previews,11-screen axe pass, source-state/local-voice guards,320–1920/200% text-scale and keyboard evidence. No hosted CI or repeated full application integration claim.

Post-deploy: production-smoke.mjs passed actual Chrome signed-out gate/API401/no-store/noindex and old home/church/reader200/auth flags preserved. API console readiness200 with connected/current/tenantIsolation enforced. Runtime module contains g01-preview-1 and SHA256edc7fa6b349f2923ba720400b544be7facb7318414c0c78d0f25baa2e3f3a808; immutable artifact hash check matches. Configured subject count1 and fingerprint unchanged. Positive production owner access was verified at G00; G01 actual owner authenticated gallery/design review is pending, not fabricated.

Recovery: restore accepted G00 API digest3a57641ebdc6c8dac4a5b4899d743f0e25380c37f84dc9c78080bd2ce3b0c315 and frontend5b691b3f7436f935438af25f9ad3d5270056d30f2cb038739dc0f342ee57c874; keep platform grant, worker and all existing settings. No migration; compatible previous images retained. Verify readiness, protected report and old public reader after rollback if required. Do not delete data.

Final gate state: DEPLOYED_PENDING_VERIFICATION — technical deployment verified; G01.A06 explicit approval of all95 manifest screen/state scopes remains required. No G01 deployed-completion weight or completed-gate count yet. REVIEW.md and immutable design/manifests/G01.1.json form the consolidated owner decision packet. No production feature work before approval.
