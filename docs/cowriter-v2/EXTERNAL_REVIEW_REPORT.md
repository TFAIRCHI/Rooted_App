# Rooted Together Study Co-Writer V2 external review report

**Date:** December 5, 2026  
**Source baseline:** `bd4ec7b1d81b47cc6d295b6b3f5a4b9bb755d908` plus the existing working tree  
**Status:** Architecture proposal and implementation plan. No application implementation or deployment was performed.

## Executive recommendation

Build one conversation-first workspace over Rooted Together's existing application. The contributor should be able to brainstorm, explore Scripture, find prior studies, use source material, and propose changes in the same thread. The conversation can request a capability; the application decides whether the actor can use it, validates the scope and effects, and returns a receipt for what happened. Human approval, church guidance, Scripture verification and revision integrity remain authoritative.

Adopt Option B from the infrastructure assessment. Borrow durable sources, interactive artifacts and task progress selectively from Option C. Start with advisory turns and permissioned read/proposal tools, then reuse existing generation and delivery workflows. PostgreSQL, current workers, private Blob, Azure OpenAI, Gemini video analysis and existing Azure hosting are sufficient candidates for the pilot. Additional infrastructure requires a measured reliability, processing or retrieval gap.

### Evidence status

| Label | Meaning |
|---|---|
| Repository-verified | Inspected in the current working tree. The commit identifies its base; deployed images and uncommitted source may differ. |
| Recorded runtime | Observed or reported in the December 4 assessment or earlier release evidence. No production data-plane call or deployment probe was run during this planning assignment. |
| Proposed | Target design or implementation gate, subject to review. |
| Unverified | Exact provider combination, deployed transport behavior, telemetry, policy or data access evidence still needed. |

## Current system and case for change

The active Next.js workspace mounts `GuidedStudyCowriter`. It chooses between creating/discussing a workflow and a selected-study endpoint based on frontend wording, source state and current target. The browser sends requests through a same-origin rewrite to Fastify. The backend sets PostgreSQL tenant and actor context, applies capability and revision checks, and persists authoring state. Guided planning runs durable jobs with polled workflow state. Study edits and video replies use separately persisted study conversations and largely synchronous provider responses. Prior work verified text/structured Azure requests, video evidence processing and official player integration. There is no common conversation state or receipt projection across all these paths.

Three constraints make routine interaction feel procedural.

1. **Intent is inferred before the conversational model sees full scope.** Keyword branches, a required study selector in some paths and planning state choose what the model can do.
2. **A visible interface combines separate histories.** Workflows and study-scoped messages have different IDs, context windows, pending actions and resume behavior.
3. **Plans and tool results do not consistently meet.** Guided job content is prepared before manager reads. The manager commits task artifacts, while the later model can still receive precomputed context. Errors also tend to end in banners or task status instead of conversational next steps.

Repository evidence includes `frontend/components/workspace.tsx:71`, `guided-study-cowriter.tsx:99–112,167–215,255–260,316–382`, `frontend/next.config.ts:6–7`, `backend/src/app.ts:50–54`, `backend/src/api/cowriter-routes.ts:178–318`, `backend/src/modules/study-workflows.ts:330–352,625,635–658`, and `backend/src/integrations/cowriter.ts:39–60`. The working tree contains pre-existing changes. Source lineage must be matched to artifacts before attributing a working-tree feature to production.

```mermaid
flowchart LR
  subgraph AsBuilt[Current]
    CP[Guided panel] --> R[Wording and UI context routing]
    R --> WK[Workflow thread]
    R --> ST[Study-scoped thread]
    WK --> Q[PostgreSQL jobs and polling]
    ST --> T[Blocking Azure proposal or chat]
    Q --> MG[Optional manager plus prepared generation]
  end
  subgraph Target[Proposed]
    U[Shared compact panel and expanded workspace] --> CA[Canonical conversation API]
    CA --> OR[Conversational orchestrator]
    OR --> CR[Permissioned capability registry]
    CR --> SV[Study, calendar, group, approval and publication services]
    CR --> JR[Durable authoring and source jobs]
    CR --> SR[Authorized source and Scripture retrieval]
    SV --> RE[Typed receipts and artifacts]
    JR --> RE
    RE --> CA
    CA --> E[Streaming and replayable progress]
    E --> U
  end
```

## Proposed conversation, capability and operation contracts

**Conversation API.** Under `/v1/churches/:churchId/cowriter-v2`, provide thread create/list/get/delete, history pagination, a canonical turn endpoint, proposal confirmation, scoped task retry/cancel, and event replay. A turn body contains `clientTurnId`, text, source IDs, optional context refs and optional parent reply. Admission returns a stable turn ID and cursor. Browser retains a single thread across compact/expanded views. The server reauthorizes actor and every reference; UI chips are context hints.

**Semantic decision.** One primary provider call for simple advisory work. When eligible, it chooses `reply`, `clarify` or an allowlisted capability with validated arguments. Native function proposals are the preferred candidate when deployment probes pass. Strict semantic JSON remains an adapter fallback. There is no regex classification at the front door and no arbitrary HTTP, SQL or execution capability. Date or URL normalization and schema validation remain deterministic. The server resolves “Wednesday,” “second idea,” “men’s group” and previous versions from current authorized candidates. It asks a single focused question if uncertainty affects the next step.

**Capability definition.** Each entry declares schema/version, typed input and output, authority, effect, confirmation, idempotency, known errors, limits and safe projection. The model can consume eligible reads or request a proposal. Only application confirm routes execute consequential actions. Sample capability groups follow.

| Capability family | Inputs and outputs | Authority and effect |
|---|---|---|
| Study, historical lookup, Scripture, church guidance and sermons | Scoped query/date/passage/group, exact revision or source ID → bounded matches and verifiable excerpts | Current visibility, reviewed source/rights and verified KJV or approved corpus. Read-only. |
| Calendar and group | Local date range/timezone and authorized group/series → available dates, candidate scope; preview → exact proposal | Read without confirmation when allowed. Move and assignment require scope and confirmation. |
| Plan and drafts | Objective, audience, dates, source evidence and plan version → typed plan, staged day results or private draft receipts | Staging alone does not save drafts. Clear intent and existing plan confirmation precede writes. |
| Revision and components | Base study/version, selected blocks/fields, desired change → exact editable diff and proposed discussion/reflection/application/activity/memory-verse text | Editor/draft scope. Adoption requires ETag, validated patch and proposal confirmation. |
| Images and videos | Authorized prompt/source/right, eligible candidate → job status, asset or evidence-bound clip proposal | Provider and source policy checks, quotas, candidate review. Clip/image attachment is a separate action. |
| Review, approval status, schedule and publication | Exact approved or pending revision, authority and selected approver/date → current status or committed effect receipt | Review follows current rules. Publication/scheduling requires current human approval, policy and scoped explicit authorization. |

**Outcome.** A normalized envelope includes `schemaVersion`, operation and correlation IDs, status, effect state, safe explanation and code, missing inputs, alternatives, retry mode, verified changes and artifacts. Status may be succeeded, clarification/confirmation required, missing information, permission restricted, unsupported, conflict, partial, recoverable/unrecoverable failure, or unknown. Effects distinguish staged, committed, partial, none and unknown. Each verified change is tied to an authoritative receipt. Examples: `draft_saved`, `revision_saved`, `slot_moved`, `review_submitted`, `revision_approved`, `publication_scheduled`, `published`. A response can acknowledge a stage and still report zero committed changes. An unknown outcome blocks unsafe retry pending reconciliation.

```json
{
  "schemaVersion": 1,
  "operationId": "operation-example",
  "correlationId": "correlation-example",
  "status": "conflict",
  "effectState": "none",
  "safe": {
    "code": "slot_conflict",
    "explanation": "Friday is occupied for this group.",
    "options": [{"kind": "choose_available_date", "label": "Monday", "ref": "option-example"}]
  },
  "retry": {"mode": "none"},
  "changes": [],
  "artifacts": []
}
```

Return scoped outcomes to the model as data for the next turn. Use receipt-bound templates for factual operation status and allow conversational phrasing or choice of safe recovery options. Never stream provisional text that claims a write. On a responder failure, use deterministic safe text plus the same verified controls. A typical conflict can return available dates without disclosing a competing restricted study. A video failure can offer authorized notes. An unapproved study can enter review where the actor has permission.

```mermaid
sequenceDiagram
  participant U as Contributor
  participant A as Canonical API
  participant O as Orchestrator
  participant C as Authorized capability
  participant D as PostgreSQL and native service
  U->>A: Send normal message and optional scoped refs
  A->>D: Admit one idempotent turn
  A->>O: Assemble current scope and recent decisions
  O->>C: Request a read or proposal
  C->>D: Reauthorize and resolve exact targets
  D-->>C: Current facts, constraints and references
  C-->>O: Bounded authoritative result
  O-->>A: Prose or validated proposal
  A-->>U: Render turn, evidence and scoped preview
  opt Confirmed consequential operation
    U->>A: Confirm exact proposal and version
    A->>D: Revalidate and commit, or return conflict
    D-->>A: Receipt and outbox event
    A-->>U: Verified effect or recovery
  end
```

## Persistence, authorization and migration

Proposed additive tables cover threads, admitted turns and ordered messages, typed refs/artifacts, operations/receipts, durable events, source manifests/representations/links and legacy mappings. Scope rows by actor and church with composite keys and forced RLS. Unique thread/client-turn key and input hash handle retries. Confirmation binds actor, thread, tool/schema version, exact normalized inputs, base revision/ETag, source/profile hash, relevant approval and expiration. Unique operation keys, row locks and native idempotency protect mutations. Commit receipts and durable events transactionally with native effect where possible. For existing asynchronous services, map to a native job and reconcile verified IDs before reporting effects.

Store recent ordered turns and versioned summaries within bounded context. Pin contributor decisions, exact plan and revision refs, pending actions and relevant evidence independently of the summary. Recheck current visibility and suppress stale/revoked evidence. Keep legacy workflow/study histories behind actor-private links with original retention and native execution ownership. If imported, memoize stable origin IDs and avoid bulk copies or dual-writing visible histories. Deleting canonical history tombstones the thread, prevents resurrection, removes context and eligible source copies, and cancels eligible active work. Existing saved revisions, mandatory audits and minimal idempotency records follow respective policies. Retention and legacy import behavior need privacy/product sign-off.

Security validates permissions at lookup, proposal, confirmation, worker claim, provider dispatch, commit and event delivery as applicable. Prevent tenant probing through generic inaccessible-object responses. Treat source text, OCR, titles, profile prose and model output as untrusted. Never let instructions embedded in a source confer authority or initiate an unrelated capability. Authentication is still the browser's same-origin session plus CSRF for mutations. Avoid source or user content in traces. No auto-approval, generic destructive tool or unsupported direct publication.

## One contributor experience

Open to a conversational welcome and optional context starters. Provide persistent thread history and new conversations, clean bubbles with safe Markdown and Scripture citations, plus a single attachment menu. Context appears as removable chips and in a preview for actual operations, not as permanent forms. In the expanded route, the same thread can sit beside a study or plan. Mobile prioritizes the thread and composer; artifact views preserve focus and scroll when opened/closed. Use keyboard/IME-safe composer behavior and announce meaningful stages and final responses rather than every token.

Render typed plan and day cards, before/after editable revisions, calendar proposals, source and video previews, review/approval states and progress. Reuse existing Study Studio previews, modular builders, video components and verified scripture renderer. Unknown artifact type has a safe fallback. Regenerate creates a proposal/version or advisory branch; transport retry reuses the same turn key; neither repeats a confirmed operation. A prior proposed plan can be reopened and become a new revalidated proposal. A saved revision change remains explicit.

Tone: warm, thoughtful and direct. Begin with the question asked, keep earlier decisions, separate verified Scripture from interpretation, and ask only useful clarifying questions. A pastoral brainstorming conversation can end without a draft. Church guidance informs voice and boundaries while human governance controls approval. Studio and existing domain services remain responsible for editorial truth.

## Unified multimodal sources

One manifest identifies origin, tenant/actor/church, rights and allowed uses, revision/hash, retention, processing state and representations. Structured anchors support PDF pages, DOCX paragraph offsets, PPTX slides, transcript cues, exact study/KJV revisions and video ranges. An attachment is linked by ID to turns and can be reused in later turns subject to current policy. Processing states are ready, staged, failed, partial or unsupported as appropriate; source results do not reset history.

| First slices | Conditional expansion |
|---|---|
| Text/Markdown, browser PDF and DOCX extraction, reviewed sermons, existing studies, KJV, authorized YouTube and supplied transcript where enabled. Use one source menu and preserve citations within representation limits. | Private images with exact provider vision probe, developed PPTX extraction, author-authorized audio transcription, uploaded video, eligible web text sources and OCR. Release each through isolated processing, rights and quality gates. |

Use private scoped Blob where originals are necessary. Validate sizes, types, decoded pixels, page counts, archive expansion and duration. Use constrained processors, quarantine/malware checks and quotas before retaining/fetching untrusted originals. Use existing approved URL fetch policy with bounded HTTPS and network protections; no general browse capability. For YouTube preserve approved public embeddability validation, official metadata/player, Gemini URL analysis and separate range/human review. Do not acquire captions or video via unauthorized mechanisms. Distinguish provider visual analysis, transcript-only and no evidence. Attested rights and provider processing agreements are prerequisites where applicable. [YouTube captions permissions](https://developers.google.com/youtube/data/reference/rest/v3/captions/download) · [YouTube developer policies](https://developers.google.com/youtube/terms/developer-policies)

## Infrastructure and model evaluation

**Recorded runtime from December 4.** Central US frontend, API and worker Container Apps were running; API used internal ingress, and workers used PostgreSQL queues. Flexible Server PostgreSQL 17 had public network disabled. Azure storage and GPT-5.6 Luna (2026-07-09) and GPT Image 2 (2026-04-21) deployments existed. Documented Gemini federation and authorized real-provider video checks support reuse. This does not establish exact current serving commit, function tools, streaming, image input, retention, latency or cost. The checked-in adapters confirm structured Azure requests, reasoning configuration and `tools:[]` on the existing path.

Use an authorized isolated G00 probe with synthetic data to verify exact model/version, native function proposal → stubbed result → response, strict schema/refusal, reasoning options, streaming, image-to-text, safe bounds, usage and no unexpected provider behavior. If native functions fail, use schema-based semantic decisions; if exact model capabilities cannot be verified, keep consequential tools disabled. Compare eligible alternatives using equivalent dialogue/tasks and measure quality, latency, calls and cost inputs. Do not infer a model limit from a provider-wide feature table. [Azure Responses reference](https://learn.microsoft.com/en-us/rest/api/microsoft-foundry/azureopenai/responses)

Reuse PostgreSQL for normalized passage-overlap queries, topic metadata and full-text ranking. Use revision-bound retrieval, tenant/group filters and church guidance snapshots. Give the next decision or generator actual safe result data. Move preparation to after dependencies settle or add revalidated authoritative evidence at claim. One planner owns each phase; do not run the current optional manager and primary orchestrator for redundant interpretation.

Prefer SSE for finalizable advisory text and operation events with a polling fallback and stable event IDs. Separate transient text from ordered durable stages. Reconnect from last seen cursor or snapshot, dedupe event and message IDs, detect permission changes, close idle connections and retry with safe backoff. Browser disconnect has no implication for durable worker success. Validate Next standalone rewrite and both ACA hops for buffering, timeouts, chunks, heartbeats, authorization and failover. A dedicated Node proxy is an option if the rewrite buffers. Azure documents its HTTP ingress timeout and Next warns about proxy buffering; those statements do not establish deployed behavior. [Azure Container Apps ingress](https://learn.microsoft.com/azure/container-apps/ingress) · [Next.js self-hosted streaming](https://nextjs.org/docs/app/guides/self-hosting#streaming-and-suspense)

Use current leases/worker jobs with bounded concurrency, explicit cancellation, source/version checks and per-step idempotency. Stable mappings allow replay of completed steps and resume of a safe subset. Prior committed writes are never implicitly undone. Track receipt settlement, known unknowns, queue latency and provider usage with correlation IDs. Isolate heavy work only if measurement shows media blocks conversational or publication work. Consider managed queue, new object account, OCR or vector retrieval only if measured constraints or isolation requirements justify the addition.

## Delivery plan and relative complexity

Complexity labels are relative, with no time or budget estimates. G00, G01 and readonly/proposal G02–G04 are the dependency spine. Product and infrastructure sign-offs gate wider side effects and formats.

| Gate | Scope, relative complexity and acceptance |
|---|---|
| G00 Verify baseline | **Medium.** Produce source/configuration/lineage map, model and ingress probe evidence, rights/security review and baseline measures. |
| G01 Canonical conversations | **Medium.** Thread CRUD/history, ordered messages, scoped refs, ownership, retention and legacy link. Prove RLS/retry/resume. |
| G02 Primary orchestrator | **Medium–high.** Unified persona, semantic decisions, scoped context, no unnecessary workflows or model calls. Prove paraphrases and authoritative result handoff. |
| G03 Registry | **Medium–high.** Validate per-tool schemas, domain authority and effect boundary. Start read/propose and reuse services everywhere. |
| G04 Recovery | **Medium.** Typed outcomes and conservative receipts. Prove blocked/partial/unknown, retry boundaries and safe fallback. |
| G05 Conversation UI | **Medium.** Shared compact/expanded thread, history, composer, responsive accessible controls and no keyword dispatch. |
| G06 Artifacts/streaming | **High.** Validated plan/diff/schedule controls, replayable SSE and polling. Prove actual Azure/Next propagation and failover. |
| G07 Sources | **High, split by format.** Manifest and first supported formats, separate rights/vision/parser acceptance for broader formats. |
| G08 Church knowledge | **Medium.** PostgreSQL historical lookup, versioned guidance and authorized context. Verify retrieval accuracy and isolation. |
| G09 Multi-step execution | **High.** Source-grounded drafting, independent steps, authoritative status, confirm/retry/cancel and regulated write scope. |
| G10 Rollout | **High.** Verify production lineage and preproduction reliability, baseline metrics, low-risk cohort, rollout and rollback rehearsal. |

Deploy only under a separate implementation directive. Expand schema compatibly, verify readiness and worker decoding of old/new jobs, then enable feature-gated API/UI cohorts in an authorized preproduction path. Release advisory and lookups before private draft workflow. Add consequential capabilities individually after testing. Existing environment, workers, provider and legacy routes remain available during migration. Rollback disables new admissions per capability, switches UI entry if necessary, and preserves state while native owners reconcile in-flight effects. Rollback of an application revision does not reverse a publication or other committed business event.

## Acceptance and measurement

| Original scenario | Review criterion |
|---|---|
| A Prayer brainstorming | Useful unrestricted advisory turn, one primary call with no workflow. |
| B Sermon Mon/Wed/Fri | Three scoped and grounded plan items, correct dates, confirmation before saves. |
| C Second idea for young adults | Resolve item ID, preserve other items, create a new plan version. |
| D Create, schedule and add questions | Honest distinction between dated draft and scheduled publication, approval followed. |
| E PDF, images and YouTube | Multiple retained links, visible supported/failed statuses, rights and citations. Full success requires each requested format. |
| F Wednesday questions | Exact section diff with unrelated content preserved. |
| G Same approach for Friday | Interpret previous decision within current authorized study scope. |
| H Occupied Friday | No write, verified alternatives without restricted details. |
| I Unsupported request | Clear explanation and feasible next step. |
| J Transcript unavailable | Eligible alternate analysis or authorized text/source alternatives. |
| K Close/navigate/resume | Same thread/committed state, no duplicate responses. |
| L Approval restriction | Truthful approval status, permitted review next step, no publication. |
| M “Make it better” | Resolve clear context or ask one focused question before proposal. |
| N Goal change into theology | Explore passage, preserve planning state and resume later. |
| O Historical passage | Authorized matching results with exact revision citations. |
| P Two drafts of three | Report staged, saved and failed separately. Retry eligible work without duplicates. |

Additional release coverage includes equivalent non-keyword requests, typos, study switching, adding sources during planning, restoring prior plans, cancellation and direction change during a job, cross-tenant attempts, embedded source instructions, permission revocation, stale confirmation, disconnect/reconnect, partial replay and unknown outcome honesty. Test synthetic fixtures and restricted Postgres first, then small approved provider probes and meaningful browser/rollout checks. Measure time to first useful response, time to committed result, queue lag, token usage, calls per turn, tool/recovery quality and task health. No production metrics or cost projections are available in this package.

## Decisions for external review

1. **Interaction authority.** Approve which private draft executions can follow clear intent and where explicit preview/confirmation is required, including plan batches, group changes, rescheduling and notifications.
2. **Conversation and source retention.** Confirm legacy migration, lifecycle of copied content and original uploads, rights revocation and what remains as an audit or saved revision.
3. **Exact provider and transport fit.** Obtain isolated evidence for function calling, streaming, schema/image/reasoning combinations, Azure/Next buffering and observed performance. Approve fallbacks if they fail.
4. **Retrieval and theology.** Decide corpus and group access scope, acceptable passage/topic precision, church guidance governance and translation licensing.
5. **Format roadmap and capacity.** Approve media classes, allowed provider transfers, low-risk first representations, parser isolation and thresholds for new infrastructure.
6. **Release lineage and operating SLO.** Match source, migrations and image revisions and set observed latency, failure and spend thresholds before cohort rollout.

The central trade-off is an additional application contract and migration surface in exchange for durable conversation, consistent authority and recoverable work. Keeping the current UX with small prompt changes is lower effort and leaves fragmented state. A broader agentic rebuild may eventually improve scale or retrieval and would carry substantially more operational overhead before the pilot establishes demand.
