# 06 — Security, authorization and approvals

The trusted API session supplies actor and church. The manager cannot select another tenant or grant itself capabilities. Every queued tool invocation rechecks active membership, assignment, capability, current target revision and RLS transaction context. Model text is untrusted input. Idempotency and expected version guard duplicate writes and concurrent edits. Audit records include initiating actor, task, target IDs, input digest, action, result and error without storing secrets or unneeded source text.

```mermaid
flowchart TD
  Intent[Contributor request] --> Auth[Authenticate and scope church/resource]
  Auth --> Risk{Action risk}
  Risk -->|read or permitted draft| Tool[Typed domain tool]
  Risk -->|schedule| Calendar[Preview conflict and approval effects]
  Calendar --> Tool
  Risk -->|publish or notify| Approval[Exact revision, role and approval check]
  Approval -->|valid| Tool
  Approval -->|missing| Wait[Waiting for approval]
  Risk -->|billable infrastructure| Cloud[Separate explicit user approval]
  Tool --> Verify[Read persisted state and audit]
```

| Request | Allowed default interpretation |
|---|---|
| “Build six studies” | Create six editable drafts in authorized series/dates once exact scope is resolved; no publication or member messaging. |
| “Prepare everything for publication” | Run readiness checks, create review requests, show blockers and approval links; do not publish. |
| “Move Wednesday to Thursday” | Preview conflict/approval consequences; commit only if authorized and target remains free. |
| “Replace image” | Produce/persist a licensed or generated draft asset only when provider/rights are available; attach to an editable revision. |

Retain the existing separation between contributor editing, pastor approval and publication scheduling. Publication and outbound message services must independently enforce their current guards, even if the manager incorrectly proposes a command. Cross-church lookups should return non-revealing failures and create an audit event. Enforce per-tenant token/currency caps and cancellation at task boundaries. Unknown provider submission outcomes must not be blindly retried.
