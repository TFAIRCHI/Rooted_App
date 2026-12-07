# Architectural decisions

**Status:** Proposed decisions for external review. No implementation or production approval follows from this record.

| Decision | Proposed choice and rationale | Alternatives, trade-offs and reconsideration |
|---|---|---|
| D01 Conversational architecture | Option B, one conversational orchestrator over existing domain services and jobs. Use Option C selectively for unified sources, durable progress and context. | Incremental workflow UX alone is cheaper but keeps disconnected thread and intent paths. Replacing the application or adding an agent framework increases dependency and migration cost without a demonstrated need. |
| D02 Canonical state | PostgreSQL actor-private canonical threads, ordered turns, refs, artifacts, receipts and events. Legacy executions remain linked. | Provider conversation state is less controllable for rights, deletion, scope and portability. A separate database would add coordination. Define retention and historical access before build. |
| D03 Semantic interface | Provider-native strict functions if current deployment probes pass. Otherwise structured semantic proposals with the same registry. | Regex command routing leads to brittle handoffs. Function APIs can have deployment and schema restrictions; adapters preserve portability. Use smaller eligible tool menus and no automatic handoff to external tools. |
| D04 Planning reuse | Pass real scoped read observations into decision/generation. Reuse durable workflow and suppress duplicate manager planning in the V2 adapter. | Relying on a task ledger alone loses factual details. A separate multi-agent runtime needs measured quality gains. Validate context minimization and claim-time refresh of source and schedule. |
| D05 Authority | Actor-scoped registry, job reauthorization and receipt-bound status. Preview/confirm consequential writes. Human approval remains exact-revision and independent. | Wider autonomous writes might reduce friction but increase stale effects and permission risk. Pilot may allow clear private draft intent, subject to existing stricter workflow rules and product governance. |
| D06 Recovery | Typed outcome and verified changes with constrained conversational interpretation and deterministic fallback. | Free prose risks overstating success. Fixed responses alone feel abrupt. Use friendly templates and model-selected safe recovery advice for important state transitions. |
| D07 Transport | POST for mutation, bounded SSE for delivery with durable cursor, JSON polling fallback. | WebSockets add session/connection management. Polling alone works through current hosting but delays first text. Accept SSE only after two-hop proxy tests. |
| D08 Sources | One source manifest and rights model, with native representations retained. Use private Blob where needed and PostgreSQL for evidence links. | Reuse browser text intake and official video mechanisms initially. Durable original-file processing increases risk and operational burden. Add isolated parsers and malware controls before expansion. |
| D09 Retrieval | PostgreSQL scoped metadata, normalized passage intervals, full-text ranking and optional vetted spelling support. | Vector index may improve semantic recall but needs labeled relevance, tenant filtering and new governance. Consider only if measured quality or scale justifies it. |
| D10 Durable execution | PostgreSQL leases, operation idempotency and event outbox. Budgeted independent branches only. | External broker/worker tier can help isolation or throughput under measured contention. Do not require it for the first release. |
| D11 Rollout | Additive schema, compatibility adapters and separate flags for UI, capability, provider/transport and format. | Dual-write would risk inconsistent privacy and ordering. Link/import once with legacy ownership and observe in-flight work. |
| D12 Model selection | Retain Azure OpenAI for primary/authoring if suitable and Gemini for authorized direct video. Reuse image and audio paths independently. | Model switch, fallback provider or provider upgrade requires capability failure or measured quality/latency/cost case plus rights review. |

## Outstanding decisions and accountable gates

| Priority | Decision owner and question | Evidence needed |
|---|---|---|
| Before G01 | Product, privacy and security. How long do private threads, summaries, imported copies, original uploads and receipts live? Which saved artifacts and audit records survive deletion? | Data map, existing 7/30-day conventions, tenant privacy policy, deletion and restore test plan. |
| Before G02 | AI/platform. Which exact approved deployment combination supports tool choice + streaming + schema + image? | Synthetic exact deployment probes, usage/timing and refusal/loss behavior. |
| Before write pilot | Domain and editorial. When is clear intent sufficient for a private draft, and when is an explicit preview mandatory? How are batch and schedule effects authorized? | Service authority matrix, risk review and role-specific tests. |
| Before G06 | Platform/reliability. Does the deployed Next/ACA path deliver useful incremental SSE events with reconnect? | Flush traces, latency/timeout, load and fallback measurements. |
| Before G07 | Privacy/multimedia. Which formats may send bytes/text to which approved providers, and which originals can be kept? | Contracts/terms, lifecycle, parser isolation and format-specific threat tests. |
| Before G08 | Editorial/retrieval. Which past studies and sermon slices are in scope and which translation corpus is permitted? | Role and group visibility map, labeled lookup set, licensing/governance records and retrieval accuracy. |
| Before G09 | Product/domain. Atomic batch, sequential private saves or both? What happens when a job is canceled after some effects commit? | Per-operation boundary, staged/persisted distinctions and fault-injection evidence. |
| Before G10 | Platform/release. Which serving image and schema lineage is authoritative, and what is the flag/cutover rollback window? | Digest→commit mapping, migration readiness, job drain/reconcile rehearsal and launch sign-off. |

Infrastructure escalation criteria include repeated queue starvation from media, measured streaming proxy limits, trustworthy extraction needs or SQL retrieval latency/recall gaps. Evaluate targeted fixes (concurrency quotas, isolated existing worker role, SQL indexes or dedicated proxy route) before provisioning additional services. No absolute costs are estimated.
