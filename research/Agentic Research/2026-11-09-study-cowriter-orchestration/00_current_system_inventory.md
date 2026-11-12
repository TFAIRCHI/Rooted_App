# 00 — Current system inventory

## Verified in the checkout

| Area | Evidence | Current behavior and reuse |
|---|---|---|
| Stack | `package.json`, `frontend/package.json`, `backend/package.json` | TypeScript monorepo; Next.js frontend, Fastify API, PostgreSQL; preserve language and contracts. |
| Selected-study Co-Writer | `frontend/components/study-cowriter.tsx`, `backend/src/api/cowriter-routes.ts`, `backend/src/integrations/cowriter.ts`, migration `019_study_cowriter.sql` | Study-bound chat, reviewed source, structured proposals and confirmed actions. Current adapter requires a specific Azure deployment name (`gpt-5.6-luna`), contrary to the new configurable-profile goal. |
| Guided multi-day Co-Writer | `frontend/components/guided-study-cowriter.tsx`, `backend/src/api/study-workflow-routes.ts`, `backend/src/modules/study-workflows.ts`, migrations `021`–`023`, `032` | Persisted plans, source hashes, confirmation, day jobs, progress, cancel/retry, and draft saving exist. It remains narrower than general multi-function orchestration. |
| Durable processing | `backend/src/workers/worker.ts`, `study_workflow_jobs`, `provider_budgets`, `outbox` | Polling worker and PostgreSQL jobs already exist. The schema has one running study workflow job per church; broader concurrency needs explicit design. Provider submission uncertainty is represented, so automatic retry must preserve that distinction. |
| Study content | `backend/migrations/001_core.sql`, `backend/contracts/study-workflow.ts`, `backend/src/modules/save-revision.ts` | Series, slots, plans, content aggregates, immutable revisions, approvals, schedules and publications are already modeled. Complete day fields include title, references, body, reflection, discussion question, application, outbound preview. |
| Permissions | `backend/src/infrastructure/database.ts`, `backend/src/modules/editorial.ts`, `backend/contracts/API.md` | Authenticated church membership, capabilities, assigned editor checks, CSRF, idempotency and RLS are reusable; recheck on every queued action at execution time. |
| Publishing | `backend/src/workers/publication.ts`, `backend/src/modules/study-lifecycle.ts`, `backend/contracts/API.md` | Revision-specific approval and schedule checks; publication worker writes persisted publications and outbox events. Existing guards must remain authoritative. |
| Images | `frontend/components/study-composer.tsx`, `backend/src/api/theme-routes.ts`, migration `009_rooted_brand_assets.sql` | Editor permits hosted image links and local previews. Theme logo bytes have tenant-scoped storage, but this is not a study illustration pipeline or image generation/editing service. |
| Activities | `backend/migrations/029_public_study_migration.sql`, member reader/components | Engagement/community features exist, but no verified persisted quiz/game schema or scoring renderer was found. Treat interactive activities as a new product capability. |
| Scripture | `backend/src/modules/study-workflows.ts`, KJV resolver used in Co-Writer actions | A bounded verified KJV reference path exists. Translation licensing, wider passage retrieval and theological verification remain separate. |
| CI and deployment | `.github/workflows`, `deploy/azure/ci-cd-process.md`, `Dockerfile` | CI tests and manual image/Portal release pattern. Deployment report `deploy/azure/cowriter-copilot-release-20261108.md` records local verification and a rollout plan; it does not independently prove current live revision. |

## Current boundaries

- The selected-study Co-Writer still asks for adoption of proposed edits; the guided path can save confirmed multi-day drafts. The new manager should support both without assuming every chat reply is a write command.
- A successful model response does not establish scriptural truth, theological fit, approval, or persisted changes.
- No live Azure account inventory was performed. `.env` contents were deliberately not read; `.env.example` was used only to identify configuration keys.
- `deploy/azure/README.md` contains historical and superseded sections. The dated 2026-11-08 handoff is newer for Co-Writer code, but current running Azure revisions, quota and active secrets remain **unverified**.
- No baseline tests were run, per the user's research-only boundary. Prior test claims in release records remain historical evidence, not this pass's result.
