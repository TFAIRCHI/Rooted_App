# Rooted Together UX migration — November 22, 2026

User authorized production deployment after approving shared group dates/times. Released the tested working-tree application snapshot based on `bd4ec7b1d81b47cc6d295b6b3f5a4b9bb755d908`, including the UX migration, modular studio, People & Groups, distribution/privacy, Co-Writer improvements, and shared calendar. Local changes were retained; this was not a clean-commit CI release.

Release tag: `ux-migration-20261122-1`. Rollout completed November 23 UTC (November 22 Eastern).

- Backend registry digest: `sha256:54e8e4edbb385d3ac62f42126e2d05c38544f22cb5ad9c7d48ff9a2f48c0382c`.
- Frontend registry digest: `sha256:9939cc1ee232de8a04f346cbc96dbb20c9b6af39e8f746efc1f87ea1b2626872`.
- Existing migration job updated to the backend image. Execution `rooted-migrate-fxvpx72` succeeded and logged `Migrations applied`; pending migrations through 048 applied. No seed or destructive data operation ran.
- API: `rooted-api--ux-migration-1122`, Healthy, one replica, 100% traffic.
- Worker: `rooted-worker--ux-migration-1122`, Healthy, one active revision and one replica after controlled cutover. Superseded worker deactivated.
- Frontend: `rooted-frontend-centralus--ux-migration-1122`, Healthy, 100% traffic.

Preserved existing secrets, managed identities, provider configuration, networking, scales, DNS and certificates. No infrastructure provisioned. Existing PostgreSQL backup retention is seven days. Both Linux production image builds passed. The first frontend push hit a Docker proxy timeout; the second succeeded using the same image.

Production verification: API readiness HTTP 200, database connected, schema current, tenant isolation enforced. Read-only catalog inspection confirmed removal of the date-unique index, presence of the calendar lookup index and groups table, and publication group privacy policy. Homepage, sign-in, People, Calendar, Study Studio and the existing Victory Baptist published reader returned HTTP 200 in Chrome; no browser page errors. Reader at 390px had no horizontal overflow. Auth options retained localIssuer=false, demoLogin=false, accessBasedLogin=true; anonymous session returned 401.

Pre-release validation: contracts/TypeScript, both linters, prior consolidated migration validation, 11 focused real-PostgreSQL tests, and two shared-calendar browser checks passed. Authenticated production editing/group administration and live AI/SMS/email calls were not exercised; no test study, group, notification, approval or publication was created in production. Public checks are smoke validation, not a replacement for authenticated workflow tests.

Prior images: API `male-voice-20261116-1`, worker `publish-fix-20261115-1`, frontend `reader-copy-20261116-1`. Retain migrations when recovering. Older application images do not understand new group distribution and shared calendar behavior; assess compatibility with any newly created group-targeted content before restoring them. Prefer a forward fix once new workflows are in use. Maintain exactly one active worker during recovery.

Known migration limitations remain recorded in `docs/ux-migration-tracker.md`, including account-required private group reading, live-provider acceptance limits and dependency audit findings.
