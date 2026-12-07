# G00 discovery — evidence inventory

Baseline committed source: bd4ec7b1d81b47cc6d295b6b3f5a4b9bb755d908, main. Remote: https://github.com/TFAIRCHI/Rooted_App.git. Observed runtime Node v24.11.1, npm 11.6.2, codex-cli 0.167.2. Current working files materially differ from committed baseline; untracked migrations 042–048 and numerous backend/frontend changes preserved. No implied migration application or deployed-source equivalence.

## Existing capabilities vs mandatory scope

| Scope | Evidence paths and symbols | Finding / missing work |
|---|---|---|
| Stack | root/backend/frontend package.json; Dockerfile | Next 16.4.6, React 19.3.1, Fastify 5.12.7, pg/PostgreSQL; npm workspaces |
| Tenant/auth ID-01 | backend/src/infrastructure/database.ts Database.assertRuntime/assertSchema/transaction; api/tenant-boundary.ts tenantRoutes; auth/routes.ts authenticate; auth/session.ts requireMfa | Forced RLS and transaction-local church/user/permission context; OIDC and MFA. Eligibility for game rankings not established |
| Permissions ADMIN-01 | backend/src/api/onboarding-routes.ts roleCapabilities | Contributor currently includes approval/publish/settings/privacy/moderation/delete/audit. Admin omits edit/AI defaults. V2 permission policy must reconcile explicitly (D006) |
| Church home BRAND-01 | frontend/app/c/[slug]/page.tsx MemberHome; frontend/components/church-brand.tsx; backend/src/modules/theme.ts | Existing tenant home/latest/archive; no complete configurable homepage builder verified; generic platform hero/fixed weekly copy and hardcoded timezone require review |
| Study STUDY-01 | frontend/components/member-study-reader.tsx MemberStudyReader; backend/contracts/payloads.ts studyBlockSchema; modules/study-blocks.ts reconcileStudyBlocks | Structured modular study, embedded quiz/matching, local completion. No complete V2 persistent player/reference/share/resume suite verified |
| Audio | backend/src/api/study-audio-routes.ts studyAudioRoutes; integrations/study-speech.ts AzureStudyNarrator; study-audio-storage.ts; migration 044; frontend/components/study-audio.tsx StudyAudio | Azure narration/blob and native controls exist; persistent navigation playback, rewind/speed/resume not established |
| Publishing CONTENT-01 | backend/src/api/core-routes.ts publishedStudies; workers/publication.ts publishOccurrence/runLocalWork; modules/study-lifecycle.ts; api/study-adaptation-routes.ts studyAdaptationRoutes | Reviewed exact-revision publication, scheduling and audience snapshot reusable. Full journey/package entity not verified |
| CoWriter AI-01 | api/cowriter-routes.ts cowriterRoutes; modules/study-workflows.ts newWorkflow/queuePlan/confirmWorkflow/runStudyWorkflows; cowriter-orchestration.ts; cowriter-manager-tools.ts executeManagerTool | Existing conversational and structured orchestration; full six-game/journey/family/member-AI outputs absent or unverified |
| Groups | api/people-routes.ts peopleRoutes; migrations 045,047 | Existing ministries/groups/membership/study assignment and restrictive publication group access. Do not duplicate model |
| Messaging CORE-01 | api/provider-routes.ts registerProviderRoutes/runProviderWork; integrations/twilio.ts; api/public-sms-routes.ts; invitation-email.ts | Consent/suppression/send-preview/callback adapters. Deployment activation unknown; no sends authorized for tests |
| Community COMM-01 | api/community-routes.ts communityRoutes; public-community-routes.ts; modules/community-policy.ts evaluateCommunityText/screenComment | Existing discussion/moderation/rate limits; sensitive prayer/testimony/pastoral audiences require new reviewed contracts |
| Privacy/Growth | api/privacy-routes.ts subjectExport/privacyRoutes | Export/reviewed erasure foundation. No verified saved studies/private journal/prayer/memory scheduler |
| Analytics | modules/engagement.ts snapshotPublicationAudience/publicationEngagement/retireEngagementIdentifiers; api/dashboard-routes.ts dashboardRoutes | Audience/open/reaction metrics exist; no full V2 engagement days/game counts/suppression implementation |
| Six games SCORE-01 | embedded quiz/matching in payloads and reader | No independently released six-game studio, profiles, immutable attempts, normalized authoritative scores or church leaderboards found |
| DB | migrations 001–048; infrastructure/migrate.ts migrate | Advisory lock, checksums, transactions and grants. Actual deployed schema not inspected; new 042–048 untracked |

## Azure and release baseline

Repository evidence, not fresh Azure control-plane inventory: deploy/azure/README.md records resource group rooted_study_app, registry rootedtogethercr (hashed login server in runbook), private PostgreSQL/network topology and manual Portal preference. Historical regions differ; do not infer currently active region from old README.
Latest inspected acceptance record deploy/azure/ux-flow-release-20261123.md: frontend rooted-frontend-centralus--ux-flow-1123b, image ux-flow-20261123-2, registry digest sha256:8dadb6261726ffec26ea8b6fe3aff5a5a5a5a98a7adcf7f0d88fbb70b0e3241a7e; API/worker ux-migration-20261122-1. Recorded rollback frontend ux-migration-20261122-1; preserve API/worker/settings. These are historical accepted facts, not newly queried runtime identities.

.github/workflows/check.yml defines push/PR CI with isolated PG17 and lint/typecheck/unit/integration/build/Playwright. Hosted run, branch protection and current actual Azure revisions were not queried. deploy/azure/ci-cd-process.md defines manual Docker/registry/Portal deployment; it does not establish CD. No approved staging or authenticated preview found. D001 blocks G00 release; no resources provisioned and no credentials inspected.

Live read-only probe 2026-11-26: https://rooted-together.com/ HTTP 200; /c/victory-bc HTTP 200; /api/v1/auth/options HTTP 200 with localIssuer=false, demoLogin=false, accessBasedLogin=true. This proves route delivery/auth flags, not authenticated access, audio, DB readiness or release identity.

## Baseline checks and budget

Scripts: npm run lint, contracts:check, typecheck, test:unit, test:integration, test:e2e, build, test:gate, test:research. No production database tests or live sends. Full suite not run for documentation-only G00. See gates/G00/EVIDENCE.md for actual current check results; prior release tests remain historical, not current acceptance.
G00 documentation integrity checks must cover 18 weights total 100, frozen IDs, role count, directive bytes and absence of fabricated release/approval. Functional gates use §10 bounded batch/CI/smoke policy, maximum two focused repair cycles per failure. Mandatory CI takes precedence.

## Isolation and restart

Separate worktree C:/Users/tyler/Documents/Rooted_App_member_v2_g00 on initiative/member-v2-g00 starts at HEAD and excludes preexisting dirty changes. It is safe for documentation; not yet a faithful production implementation baseline (D005). Current session native collaboration ran DISCOVERY with fork_turns=none, read-only evidence boundary. No claim that other specialists ran. Registry files define role boundaries; future production ownership globs remain unassigned until exact scoped packets.

## Fresh Azure evidence, November 26 follow-up
az account show succeeded (Azure subscription 1 Enabled), Docker server 28.3.2. Authorized az resource/containerapp read-only queries confirm current Central US frontend, API and worker; old East US frontend uses pilot image with external ingress. No dedicated protected staging identified. Manual rooted-migrate job exists; no job run for preview.
API rooted-api--ux-migration-1122 Healthy, RunningAtMaxScale, one replica; image ux-migration-20261122-1. Frontend rooted-frontend-centralus--ux-flow-1123b Healthy, Running, one replica; image ux-flow-20261123-2. Single revision mode, API latest revision 100% traffic. API env names inspected without secret values; no existing preview/platform grant setting found.
Other existing infrastructure inventory includes private Central US PostgreSQL, Central US VNet/environment, ACR, logs/alerts, CIAM directory, email/communications, private study-image storage and AI account/project. None provisioned or changed. No secrets retrieved. No assumed entitlement from Azure account identity to application platform preview.
