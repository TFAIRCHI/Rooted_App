# 03 — Specialist and tool contracts

## Shared contract

Each task has `taskId`, `runId`, `churchId` from trusted context, `actorId`, `role`, `inputs`, `dependsOn`, `targetRevision`, `maxCalls`, `deadline`, `status`, `output`, `sourceRefs`, `artifacts`, `errors`, `attempt` and `schemaVersion`. No role receives raw SQL, arbitrary HTTP, shell execution, or a cross-tenant search tool. The manager validates the returned schema and evidence, then decides whether another role or tool is needed.

| Role | Input | Output and validation | Allowed tools |
|---|---|---|---|
| Research | Reviewed sermon/source IDs, passage, query | Claim/source-span pairs, confidence, unknowns; separate source text from interpretation | Tenant-scoped read source, KJV lookup, approved-content search |
| Theology | Draft revision, provenance, church doctrinal profile if present | Claim review with passage context, policy match/unknown, human-review flags | Read only; no approval grant |
| Curriculum planner | Request, dates, audience, source notes | Actual plan/day fields and dependency map; progression and schema validation | Read calendar/studies, propose plan, create authorized draft via manager |
| Visual design | Study draft, concept, licensed input asset | Asset proposal or persisted version ID, rights metadata, attachment verification | Asset read; generate/edit only with configured approved provider; attach draft |
| Activities/game | Draft objective, supported activity type | Questions, answer key, scoring/schema checks | Read draft, create/update supported draft activity |
| Publishing | Draft, approval and readiness state | Missing-gate report or approval request; verified publish ID only after domain service succeeds | Read readiness, request approval, guarded publish service |
| Calendar | Church timezone, slots, conflicts | Proposed or committed dates with persisted IDs and DST resolution | Read calendar, guarded move/schedule service |
| Memory verse | Passage/context, translation rights, series history | Reference and rationale, duplicate warning; quoted text only from licensed source | Read permitted Scripture and series references, edit draft field if schema supports |

## Tool rules

Wrap existing `saveRevision`, editorial, study lifecycle and workflow services where possible. Every mutating tool validates Zod input/output, requires current capability and resource scope, uses idempotency key and expected revision/version, commits within a short transaction, writes audit provenance, and returns IDs plus freshly read state. A failure after one of several operations yields `partially_completed` with verifiable IDs and a safe recovery action. Do not imply global transactionality across model calls, files and database writes.

| Risk tier | Examples | Execution rule |
|---|---|---|
| Read | Study, sermon, approved source, calendar | Authorize and bound result size. |
| Draft reversible | Create series/draft, revise study, attach proposed image/activity | Natural-language request can authorize within actor scope; show diff and revision. |
| Scheduling | Move slot, prepare schedule | Apply existing calendar conflict and capability rules; preview impact on approvals. |
| Public/outbound | Publish, notify members | Require existing role-appropriate approval and exact revision/preview, then call domain service. |
| Infrastructure | Provision model/storage/queue | Separate user approval and cloud procedure. |

Interactive games are a real schema/UI gap. In the first build, the specialist may create only activity types backed by an implemented renderer and scored answer validator. A request for an unsupported game returns a proposed design or explicit gap, never a claim that it was saved.
