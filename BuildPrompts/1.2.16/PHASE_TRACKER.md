# 1.2.16 phase tracker

| Phase from master prompt | Current status | Evidence or remaining work |
|---|---|---|
| 0. Baseline | Local source inventory complete; cloud inventory pending | Research 00/05; baseline backend checks in evidence. Current Azure account state was not inspected. |
| 1. Orchestration foundation | Implemented for guided study workflow | Typed graph, role selection on new and follow-up requests, dependency and cycle checks, persisted status, artifact IDs, cancellation/retry state. General multi-function manager and bounded replanning remain. |
| 2. Context and research | Existing reviewed-source/KJV path reused | Source check recorded as specialist artifact. Broader approved-study retrieval and claim-level citations remain. |
| 3. Study creation and revision | Three-week batch creation and limited checks implemented; existing selected-study edits retained | Nine-day integration test saves drafts and read-backs IDs. Stored reports check allowlisted references, KJV, required fields and provenance. Theological claim review remains a pastoral hold. |
| 4. Visuals and activities | Multiple choice quiz and matching activity implemented; visuals unavailable | Both activities are validated, saved in the study revision, editable by contributors and scored by the member reader. Image provider and study asset/version pipeline remain. Image requests produce partial status. |
| 5. Calendar and publishing | Calendar and persisted readiness checks integrated | Calendar date validation recorded. Publication readiness reads actual current revisions and review/approval state; approval request and publication remain in the existing guarded study UI, not manager commands. |
| 6. Durable execution and UI | Existing jobs reused, task progress added | Refresh/resume and worker retry paths exercised by integration tests. UI shows role-level work and partial status. |
| 7. Production readiness | Local checks and images passed; not production-ready | Unit, integration, lint, typecheck, build and full 27-test browser suite pass. Local backend/frontend `linux/amd64` images are built. Live model quality, image capability, security review, cost/scale, and release/rollback validation remain. |

Do not interpret a passed local test as provider or production certification. New cloud provisioning and production publication remain separate approval gates.
