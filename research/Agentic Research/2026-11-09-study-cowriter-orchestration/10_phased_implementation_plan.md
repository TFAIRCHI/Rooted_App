# 10 — Phased implementation and rollback plan

The user reviewed this research and authorized implementation on 2026-11-09. The current local increment and its exact coverage are recorded in `BuildPrompts/1.2.16/PHASE_TRACKER.md`; the phases below remain the target sequence, not a claim that all gates passed.

| Phase | Scope | Gate |
|---|---|---|
| 0. Baseline | Review this research, current deployed resource facts, test baseline and doctrinal/translation policy | Inventory corrected by owner; no invented resources; baseline results recorded after authorization to proceed. |
| 1. Foundation | Versioned manager/task graph, role registry, model profile config, budgets, mock typed tools, redacted trace | Selection, parallel reads, sequential writes, bounded replan and cap tests. |
| 2. Grounding | Tenant-scoped sermon/KJV/approved-study readers; source spans, prompt-injection handling | Citations trace to exact permitted revisions; cross-church denial. |
| 3. Drafts | Curriculum, research, theology and memory verse roles; existing draft/revision services | Complex multi-day and edit journeys persist and read back. |
| 4. Visuals/activities | Study asset/version schema and provider adapter; supported activity schema/renderer | Assets attach to revisions; interactive answers score correctly; provider absence is explicit. |
| 5. Calendar/publishing | Schedule/move and readiness tools through existing services | No schedule conflict or approval bypass; prepare request does not publish. |
| 6. Durable UX | Extend PostgreSQL jobs/status, cancellation, recovery and single Co-Writer panel | Refresh/restart and partial failure reports match database state. |
| 7. Release | Adversarial, tenancy, pastor review, load/cost gates, staged feature flag | Human/provider evidence, rollback drill, release record and known limits. |

The existing durable workflow makes phase 6 a cross-cutting foundation concern: add necessary job schema in phase 1, then complete the UI/recovery gate in phase 6. Use additive, reversible migrations and keep the old selected-study and guided paths working behind a flag. Rollback means disable the manager flag, stop new task acceptance, let or safely cancel in-flight jobs, restore compatible API/worker/frontend revisions together, and retain task records for audit. Do not down-migrate data destructively as a first rollback step. If workers overlap during rollout, follow `deploy/azure/ci-cd-process.md` to keep a single active consumer until lease concurrency is proven.

No new billable resource is on the critical path until image generation/editing or another missing capability is explicitly selected. Implement disabled adapters and honest unavailable statuses while cloud choices remain unverified. Publishing and member communication remain separate role/approval workflows.
