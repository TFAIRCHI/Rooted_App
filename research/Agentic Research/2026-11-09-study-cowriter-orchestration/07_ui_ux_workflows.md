# 07 — Co-Writer UX workflows

Keep the existing floating Co-Writer and guided study panel (`frontend/components/study-cowriter.tsx`, `guided-study-cowriter.tsx`). One message box accepts the request; no agent picker. A compact plan shows intended writes and any assumptions. Status is task-level: researching, drafting, reviewing, saving, waiting for approval, complete, partial or failed. Changed study/asset/calendar cards link to persisted objects. Confirmation is reserved for existing workflow gates and consequential actions.

```text
┌ Study Co-Writer · Grace Community ──────────────────────────────┐
│ Build six studies from the reviewed sermon for the next 2 weeks │
│ Plan: 6 draft studies · Mon/Wed/Fri · 8:00 AM church time        │
│ Source: Sermon transcript v3 · Passage: John 6:68              │
│ [Review dates and scope] [Confirm drafts]                      │
│                                                               │
│ Progress  2 of 6 drafts saved                                  │
│ ✓ Research  ✓ Plan  ◌ Write  ◌ Theology review  ◌ Save         │
│ [Open draft 1] [Open draft 2] [Cancel remaining work]          │
│                                                               │
│ Needs attention: one passage interpretation awaits pastor review│
└───────────────────────────────────────────────────────────────┘
```

On page refresh, fetch persisted task state by ID. Poll initially; do not claim background completion from local React state. Show `proposed`, `saved`, `awaiting approval`, and `published` as distinct outcomes. A partial result lists successful IDs and the failed step. Retry operates on unfinished safe steps only. Accessibility: status text announced politely, buttons keyboard accessible, progress understandable without color, and links named by study/date.

## End-to-end journeys

```mermaid
sequenceDiagram
  participant U as Contributor
  participant M as Manager
  participant R as Research/Curriculum/Memory
  participant T as Theology
  participant D as Draft service
  U->>M: Create series from reviewed sermon
  M->>R: Collect cited source and plan six days
  R-->>M: Versioned plan, passages, unknowns
  M-->>U: Preview dates, revisions and scope
  U->>M: Confirm drafts
  M->>D: Save authorized drafts with version checks
  M->>T: Review saved draft claims
  T-->>M: Findings and pastor-review flags
  M-->>U: Verified draft links and remaining review
```

```mermaid
sequenceDiagram
  participant U as Contributor
  participant M as Manager
  participant I as Image adapter
  participant A as Asset store
  participant D as Study revision
  U->>M: Replace illustration
  M->>A: Read current image and rights metadata
  M->>I: Edit or generate with approved capability
  I-->>M: Candidate image
  M->>A: Persist immutable version and preview
  M-->>U: Show candidate and affected draft
  U->>M: Confirm attachment
  M->>D: Attach with expected revision
  D-->>M: New revision and asset ID
```

```mermaid
sequenceDiagram
  participant U as Contributor
  participant M as Manager
  participant C as Calendar service
  participant P as Publishing service
  U->>M: Move Wed/Fri and prepare to publish
  M->>C: Check zone, DST, conflicts and approval impact
  M-->>U: Preview moved dates and readiness
  U->>M: Confirm moves
  M->>C: Commit with versions; read back slots
  M->>P: Validate readiness and request approval
  P-->>M: Pending approval IDs
  M-->>U: Verified dates; approval links; no publication
```
