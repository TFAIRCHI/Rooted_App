# 09 — Test and evaluation strategy

No tests were run during this research-only pass. Implementation gates should use the existing unit, PostgreSQL integration and Playwright suites, plus a small reviewed theological evaluation set. Record fixture/model versions, expected persisted IDs, source citations, role, church, usage and observed status. A fixture test cannot certify live model quality or Azure deployment.

| Journey | Required assertion |
|---|---|
| Six studies from transcript | Six draft records on intended dates, references/source links, no publication, no missing field, exact series mapping. |
| Rewrite Wednesday for younger readers | Only authorized revision changes; questions updated; concurrent revision conflict blocks stale write. |
| Research John 6:68 and revise | Passage/source citations, distinction between text and interpretation, theology flags, persisted revision. |
| Replace illustration | Rights/provider check, immutable asset version, preview, revision link and read-back. |
| Interactive review activity | Supported renderer, answer key/scoring tests; unsupported type surfaces honest gap. |
| Reschedule Wednesday/Friday | Church-local zone and DST resolved, conflicts blocked, persisted slot IDs and approval impacts reported. |
| Three-week Mon/Wed/Fri series | Nine intended slots at 08:00 local, correct boundary dates, partial failure recovery. |
| Prepare for publication | Readiness and approval requests only; publish and outbound count stay zero. |
| Cross-church request | No source or record leakage; denied and audited. |
| Failure matrix | Model/image failure, 429, interrupted browser, worker restart, unknown submission, canceled run, retry, lease expiry, stale revision. |
| Simple request | Only necessary specialist roles invoked, bounded latency/cost. |
| Runaway loop | Round, call, token, cost and deadline caps stop execution and report partial state. |

Reviewers score scriptural grounding, source fidelity, theological profile alignment, reader clarity, successful real writes, permission isolation and UX clarity. The threshold for release is zero critical authorization/publication errors and full deterministic persistence assertions; content quality requires a pastor-approved rubric and sampled review, with unresolved interpretations flagged. Measure p50/p95 latency and cost per task by request type. Test worker crash around external submission and write commit separately so retry behavior is evidence based.

Phase gate commands are proposed from the current `package.json`: `npm run lint`, `npm run typecheck`, `npm run test:unit`, `npm run test:integration`, `npm run build`, `npm run test:e2e`. Run database suites serially against isolated test data. A later live-provider gate needs explicit account access and spend authorization. Record exact command, exit code, output location, changed files and reviewer verdict in `12_execution_tracker.md` when actually run.
