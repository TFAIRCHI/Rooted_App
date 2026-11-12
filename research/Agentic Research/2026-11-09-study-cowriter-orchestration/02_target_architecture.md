# 02 — Target architecture

Extend the existing `study_workflows`/worker path with versioned manager plans and tasks. Keep an adapter for selected-study chat. The manager receives authenticated actor, church, selected resource, user intent and limits. It stores explicit task dependencies, owner, input/output schema version, revision hashes, artifact IDs and error code. Model output is proposed data; typed domain tools execute writes.

```mermaid
flowchart LR
  UI[One Co-Writer UI] --> API[Fastify authenticated task API]
  API --> DB[(PostgreSQL workflow/task state)]
  DB --> W[Existing worker]
  W --> M[Bounded manager]
  M --> R[Selected specialist roles]
  R --> K[Authorized source readers]
  R --> T[Typed domain tools]
  T --> D[(Studies, revisions, assets, schedules)]
  T --> A[Approval and audit services]
  M --> DB
  DB --> UI
```

```mermaid
flowchart TD
  I[Interpret intent] --> P[Persist versioned plan and dependency graph]
  P --> Ready{Ready tasks?}
  Ready -->|independent reads| Parallel[Run bounded parallel specialists]
  Ready -->|dependent/write| Serial[Run in order with revision guard]
  Parallel --> Verify[Validate structured result and persisted state]
  Serial --> Verify
  Verify -->|recoverable gap; rounds left| Replan[Record revision and replan]
  Replan --> Ready
  Verify -->|approval needed| Hold[Waiting for role-appropriate approval]
  Verify -->|done or limit reached| End[Complete, partial, failed or canceled]
```

```mermaid
stateDiagram-v2
  [*] --> queued: request accepted
  queued --> planning: worker lease
  planning --> running: plan validated
  running --> waiting_for_approval: guarded action
  waiting_for_approval --> queued: new authorized command
  running --> completed: verified end state
  running --> partially_completed: some writes verified
  running --> failed: exhausted retry or hard failure
  queued --> canceled: cancel
  running --> canceled: cooperative stop
  failed --> queued: safe retry
```

Session state stores only UI selection and conversation display. Durable task state stores task graph, job lease, artifacts, status and audit links, so navigation or browser closure does not cancel authorized work. On restart, inspect expired leases: retry only idempotent pre-submission or confirmed failure stages. A model submission with unknown outcome stays `submission_unknown` until reconciled or explicitly retried under the budget policy.

**Concurrency:** existing partial unique index permits one running workflow job per church. Initial rollout can retain that limit and parallelize independent local reads inside a leased task. Only lift it with tested per-aggregate locks, per-user/church caps, budget reservations and safe worker overlap behavior. Recheck membership and revision immediately before commit, not only when the task is queued.

**API shape (proposed):** `POST /co-writer/tasks`, `GET /co-writer/tasks/:id`, `POST /co-writer/tasks/:id/cancel`, `POST /co-writer/tasks/:id/retry`, `POST /co-writer/tasks/:id/approve-command`; route names should be aligned with existing `/v1/churches/:churchId/study-workflows` during implementation to avoid duplicate state. Polling is the smallest existing-compatible status transport; streaming is optional after measurement.
