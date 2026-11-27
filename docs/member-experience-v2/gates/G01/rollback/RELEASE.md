# Verified restoration to G01.1

Owner explicitly selected G01.1 as the rollback target. Restored original source/artifacts b272c0ca4b357ce4db4753b668e7a26544e83600 at https://rooted-together.com/admin/design-preview using the existing immutable-image Container Apps workflow. No new build or database reversal required for the deployment.

| Component | Restored registry digest | New restoration revision | Verified |
|---|---|---|---|
| API | sha256:4775931534de01ca6feec88ce02b37e7ed7222b58614df88a4b83c814ba89568 | rooted-api--g011-restore-1127 | Healthy,1 replica,latestReady,100% latest traffic |
| Frontend | sha256:cbca138e8a14e94268097e644f53f27967b29d834e308bdca16634d3837997f6 | rooted-frontend-centralus--g011-restore-1127 | Healthy,1 replica,latestReady,100% latest traffic |

API restored and verified before frontend. Readiness200: database connected/schema current/tenant isolation enforced. Runtime g01-preview-1 module SHA256edc7fa6b349f2923ba720400b544be7facb7318414c0c78d0f25baa2e3f3a808 matches original G01.1. Explicit platform grant count1/fingerprint1d0112350d4fb234 unchanged; existing MFA/authentication settings retained. No token read or minted. Worker remains rooted-worker--ux-migration-1122 with original image.

Actual production Chrome smoke after both revisions ready: signed-out preview locked, API401, no-store/noindex,1440/390 no horizontal overflow, auth options unchanged, public homepage/church page/existing published-study reader200. No new authenticated owner browser session claimed; owner can refresh to inspect restored gallery. Evidence screenshots under rollback/evidence; production-smoke.mjs retained. Three targeted auth/continuation tests and root contracts/typecheck pass after source alignment.

Rollback is COMPLETE. G01.2 is no longer served. Preview source in the isolated branch was also restored from b272c0c (protected page, six games/styles, gallery, backend report/test), preventing accidental reintroduction. Rejected simple-gallery source was archived under refinement/archived-source; original commits/manifests/screens remain preserved. G02 foundation code remains separate/local; prior G02 artifacts contain rejected G01.2 and are invalid for promotion until rebuilt/restaged from the restored preview baseline.

No production049 migration ever ran. No church data, member experience, roles, scores, schedules, provider/worker configuration or platform access was reversed/changed. No rollback database operation, resource provisioning or notification performed. Further rollout stays on hold for owner direction about remaining refinement expectations; rollback authorization does not approve the rejected design or stale G02 artifacts.
