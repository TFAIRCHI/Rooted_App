# 1.2.16 phase tracker

| Phase from master prompt | Current status | Evidence or remaining work |
|---|---|---|
| 0. Baseline | Local source inventory complete; cloud inventory pending | Research 00/05; baseline backend checks in evidence. Current Azure account state was not inspected. |
| 1. Orchestration foundation | Implemented for guided study workflow | Typed graph, role selection on new and follow-up requests, dependency and cycle checks, persisted status, artifact IDs, cancellation/retry state. General multi-function manager and bounded replanning remain. |
| 2. Context and research | Existing reviewed-source/KJV path reused | Source check recorded as specialist artifact. Broader approved-study retrieval and claim-level citations remain. |
| 3. Study creation and revision | Three-week batch creation and limited checks implemented; existing selected-study edits retained | Nine-day integration test saves drafts and read-backs IDs. Stored reports check allowlisted references, KJV, required fields and provenance. Theological claim review remains a pastoral hold. |
| 4. Visuals and activities | Quiz/matching implemented; standalone image pilot works; Co-Writer visuals incomplete | The owner generated one image in the content editor. The image provider, Blob asset pipeline, and attachment route exist, but the Co-Writer graph still marks visual requests `capability_unavailable` and does not use them. Edit/attach/publication live acceptance remains. |
| 5. Calendar and publishing | Calendar and persisted readiness checks integrated | Calendar date validation recorded. Publication readiness reads actual current revisions and review/approval state; approval request and publication remain in the existing guarded study UI, not manager commands. |
| 6. Durable execution and UI | Complete locally | Existing PostgreSQL jobs provide bounded retry/recovery and persisted task synthesis. Guided and selected-study entry paths share one accessible specialist-plan/status component with deep links, previews, approvals, cancel/retry and refresh-resume. |
| 7. Production readiness | Partial rollout evidence; master-prompt outcome incomplete | The `study-image-20261111-1` images were pushed and the owner reported healthy migration, API, worker, frontend, Blob access, and one live image generation. No end-to-end multi-specialist Co-Writer acceptance, image edit/attach/publication, quality/cost review, or rollback drill is recorded. See [current status](CURRENT_STATUS_20261112.md). |

Do not interpret a passed local test as provider or production certification. New cloud provisioning and production publication remain separate approval gates.
