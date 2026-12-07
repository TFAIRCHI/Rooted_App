# Rooted Together — Conversational Study Co-Writer V2
## Master implementation directive | External architecture review, 2026-12-05

## 1. Mission and execution authority

Implement the conversation-first Study Co-Writer V2, not another planning package. The contributor should experience a warm, thoughtful, biblically grounded collaborator that understands goals, remembers decisions, accepts mixed sources, creates and refines weekly plans and study drafts, and explains limitations naturally. It must remain useful for brainstorming without requiring a study, source, or workflow selection.

Use the following repository documents as the implementation specification, subject to the mandatory refinements in this directive:

- `docs/architecture/AI_STUDY_CO_WRITER_INFRASTRUCTURE_ASSESSMENT.md`
- `docs/cowriter-v2/EXTERNAL_REVIEW_REPORT.md`
- `docs/cowriter-v2/TARGET_ARCHITECTURE.md`
- `docs/cowriter-v2/CONVERSATIONAL_UX_SPECIFICATION.md`
- `docs/cowriter-v2/CAPABILITY_REGISTRY.md`
- `docs/cowriter-v2/MULTIMODAL_SOURCE_ARCHITECTURE.md`
- `docs/cowriter-v2/IMPLEMENTATION_GATES.md`
- `docs/cowriter-v2/VALIDATION_STRATEGY.md`
- `docs/cowriter-v2/ARCHITECTURAL_DECISIONS.md`

The external report identifies base commit `bd4ec7b1d81b47cc6d295b6b3f5a4b9bb755d908` plus a pre-existing working tree. Reconcile with the actual current repository and deployed artifact lineage; do not assume that baseline is HEAD or production. If any supporting document is absent, record the gap and proceed using the available consolidated report, this directive and verified code where safe.

This directive authorizes repository implementation, additive migrations in authorized isolated environments, focused tests, local builds, and validation/deployment to an already authorized protected nonproduction target if one exists and its scope is verified. It does **not** itself authorize production rollout, paid resource procurement, new external provider contracts, changes to live tenant data, broad identity grants, or real publications/notifications. Use existing approved synthetic provider probe allowances; absent verified permission/budget, use fixtures and document the live check outstanding. No credential solicitation or broad permission escalation. Do not treat access to Azure as deployment authorization.

Continue autonomously through all independent in-scope work. Do not stop at the end of every gate to ask for permission. If a protected target, provider allowance, rights decision, or other genuine external dependency is missing, record the precise affected acceptance criterion, continue independent gates and safe local validation, and request only the smallest missing authorization in the consolidated final handoff. Never bypass a security or governance gate or claim that blocked work passed.

Preserve pre-existing changes. Inventory tracked/untracked work before touching code; use isolated worktrees or similarly safe change ownership where appropriate. Never discard, reset, stash away, overwrite, publish, or commit unrelated user changes. Avoid committing credentials or tenant content. Keep coherent, scoped checkpoints with explicit provenance.

## 2. Non-negotiable architecture

Adopt Option B (one conversational layer over existing services), selectively using Option C for durable sources, interactive artifacts and job coordination. Do not rebuild Rooted Together or introduce a framework merely because it is fashionable. Reuse Next.js, Fastify, PostgreSQL, private Azure Blob, existing Node workers, Azure OpenAI, current image generation, authorized Gemini/YouTube integration, and current authentication and deployment mechanisms when suitable.

All ordinary messages enter the canonical conversational API. Retire semantic regex and keyword dispatch from the V2 frontend and do not recreate that rigidity in the backend. Preserve deterministic URL/date parsing, typed validation, business rules and scoped resolution. The user-facing conversation has one identity, regardless of provider, job, agent or specialized authoring service.

Establish one primary orchestrator with three fundamental decisions: respond, clarify, or request permitted capabilities. It may conduct a bounded sequence of reads and proposals using fresh results. The server independently resolves and validates IDs, scope, schema, effects and authorization. The model must not execute arbitrary HTTP, SQL, shell, code, or unrestricted application mutations. Use native function proposals if verified; otherwise use strict semantic JSON with validated contracts. Both adapters must satisfy the same acceptance scenarios. Do not require native function calling to implement the rest of the system.

Separate natural prose, validated proposals, durable operations, factual receipts, and user confirmations. Do not couple ordinary dialogue to mandatory plan/day schemas. Existing planning and study workflows may remain native execution engines, but no longer determine the visible conversation. Fix the known stale manager-read context gap: relevant verified results must reach subsequent decisions/generation. One planner owns each phase; avoid duplicate manager and orchestrator interpretation. Deterministic services are preferable to separate agents for calendar, permissions, KJV retrieval, revisions and publishing.

## 3. Product decisions and conservative defaults

Use these proposed product defaults for implementation and protected preview. Where existing policy is stricter, preserve it. Changes affecting live data policies, licensing, processing rights, paid services, or production access remain subject to owner approval.

| Interaction | Default behavior |
|---|---|
| General discussion, biblical exploration, brainstorming | Answer naturally; no operation or study selection required. |
| Authorized read-only lookups | Execute in context without a confirmation dialog; cite exact evidence when relevant. |
| Unsaved plans, section proposals and candidate media | Create/refine freely within bounded quotas; label clearly as proposals, not saved studies. |
| Single private new draft | If the user explicitly requests saving and all scope is verified, honor existing draft confirmation/business rules; no redundant prompts. Otherwise offer a scoped save action. |
| Multi-study draft creation | Present exact proposed dates, audience and study plan; obtain one explicit batch confirmation, then execute eligible work without confirmation after every day. |
| Existing saved-study revision | Present a scoped diff and require explicit adoption; preserve unrelated content. |
| Group assignment and rescheduling | Show exact targets, effects and known approval consequences; require confirmation. |
| Review submission | Show exact revision and approver/target; follow native authority and confirm the state change. |
| Scheduling publication, publishing, notification delivery or destructive operations | Require explicit scoped authorization plus native human approval, current revision and applicable policy. No silent publication, deletion or notification. Do not expose generic destructive tools. |
| Unknown execution status | Reconcile with authoritative records; never silently retry a potentially committed effect. |

Confirmation should feel like a natural part of conversation, not a succession of forms. A single valid action-specific confirmation can authorize the exact batch displayed. Bind any supported natural-language confirmation to a single unambiguous pending proposal through server validation, or use a contextual confirm control; generic model assent cannot authorize a write. Expired or changed proposals require fresh validation. A later instruction cannot silently expand an approved scope.

Privacy defaults for preview: retain canonical private threads for a configurable 30-day inactivity window, subject to existing stricter policy and owner review before production; do not silently extend legacy seven-day/30-day retention or resurrect expired records. Prefer actor-private legacy links over bulk copying. Use sources only within authorized scope and the shortest applicable retention/rights period. Delete/tombstone conversation and remove eligible derived copies, cancel eligible jobs, and prevent resurrection; saved study revisions and required minimal audit/idempotency records follow native policy. Do not add automatic long-term personal memory or cross-contributor memory. Church guidance is versioned, governed application data; any future personal preference persistence must be transparent, editable and explicitly supported.

Use the existing approved Scripture corpus (verified KJV where currently implemented), church-specific reviewed theological guidance, current group visibility and exact revision references. Distinguish canonical Scripture from commentary and interpretation. Never invent a quotation, sermon claim, source location or consensus. Do not enable unlicensed Bible translations or expand theology/source access by assumption.

## 4. Conversational quality is a release requirement

Implement a unified persona, shared across advisory responses, specialist results and recovery. The Co-Writer is a warm, direct, thoughtful and biblically grounded collaborator for contributors, ministry leaders and pastors. It helps them achieve meaningful discipleship outcomes, rather than merely completing internal workflow steps. It can discuss ideas, offer constructive suggestions, explore Scripture, refine proposals, and return to a prior goal.

Avoid scripted acknowledgments on every turn, overenthusiasm, generic praise, repetitive forms, internal codes, unnecessary follow-up questions and long generic answers to simple requests. Ask a focused question only when an ambiguity affects the outcome. Carry forward previously supplied details and clearly distinguish user preferences, assumptions and confirmed facts. If the user changes only Wednesday, preserve Monday and Friday. If the user changes direction, retain relevant pending work without continuing a now-invalid operation.

When an operation fails, explain what was attempted, what is known, what actually changed (if anything), and the practical alternative. Do not promise unavailable operations or imply background work is running unless a durable job exists. Do not require the user to restate a failed request if the system can safely recover from saved intent and context. Never expose private model reasoning, raw stack traces, secrets or inaccessible tenant data.

Example desired turns (illustrative, never hardcode these as the only accepted phrasing):

- “I don't know what direction to take for prayer this week.” → Discuss helpful biblical themes without creating a workflow.
- “I like the second idea, but make it more relevant to young adults.” → Resolve the exact prior plan item, propose a focused change, preserve other items.
- “Move Wednesday's study to Friday.” → If the slot is occupied, explain the verified conflict and offer available alternatives without exposing restricted studies.
- “Can we use this YouTube video?” → Explain actual analysis availability and rights, then offer source selection or authorized notes if inaccessible; retain all earlier context.
- “Publish all three.” → Distinguish drafts, approvals, scheduled publications and actual published results. Explain the permitted next step for each.

Measure quality independently of functional success. A valid tool call followed by a robotic response is not sufficient. Use a compact rubric (0–2 each) for goal understanding, continuity, natural tone, helpfulness, truthfulness and appropriate clarification. Require at least 10/12 per core scenario in preview, no zero in truthfulness or continuity, and document evaluator reasoning and representative transcripts. Human/product review is required before broad release; do not represent model self-grading as independent user evidence.

## 5. Canonical conversation, tools and persistence

Implement the report's `/v1/churches/:churchId/cowriter-v2` contract or an equivalent repository-consistent version with thread create/list/get/delete, paginated ordered history, idempotent turn admission, proposal confirmation, retry/cancel and event replay. Use one thread across compact and expanded experiences, with context chips as hints, not authority.

Persist tenant/actor-scoped threads, turns, messages, typed references, summaries, proposals/artifacts, operations/receipts, replayable events, source manifests and links to legacy execution records. Use additive schema changes, composite relationships, forced RLS as applicable, bounded queries and stable origin IDs. Reuse existing domain constraints. Verify actor/church/group permissions at lookup, proposal, confirmation, worker claim, dispatch, commit and delivery as applicable. No cross-tenant retrieval, leakage through errors, cache or stream replay.

Use stable client turn IDs and input hashes, deterministic operation keys, locks, native idempotency and receipt reconciliation. Define concurrency explicitly: serialize or version conflicting conversational turns; allow compatible advisory work during durable jobs; bind generation to an immutable input snapshot. Late results remain linked to their originating plan/task, never overwrite a newer plan; changed/revoked scope prevents unsafe commit. Deletion or permission revocation must prevent future context reuse and event access. Retain summaries with version and provenance; pin exact decisions and object references separately rather than trusting summary text. Keep context bounded and retrieve only relevant authorized material.

Expose a typed versioned registry for study search/get/history, Scripture, church guidance, sermons, calendar/availability, groups, plans/drafts, revision/diff, modular content, activities/memory verses, image/video, group assignment, reschedule, review, approval status, publishing and scheduling. Wrap existing business services, not duplicated logic. Each capability declares input/output, effects, authorization, confirmation, quotas, idempotency, and safe outcomes. Restrict capabilities per actor and context. If capability exposure is not safe, mark disabled and explain the reason rather than fake success.

Use the proposed outcome envelope with status, effect state, safe explanation, missing inputs, alternatives, retry mode, verified changes, artifacts, operation and correlation IDs. Distinguish staged/committed/partial/none/unknown and native receipt types. Transactionally couple effect, receipt and durable event when possible; for existing async services, reconcile native IDs and status before publishing claims. Safe alternative dates/targets must come from current authorized data. Send safe outcomes into a bounded conversational synthesis step where useful; fall back to deterministic friendly language and identical action controls when synthesis fails. Never stream a provisional success claim for a mutation.

## 6. Experience and source requirements

Build the actual conversation-first UI, not only API contracts. Maintain Rooted Together styling and the existing Study Studio editing integration. Provide compact panel and dedicated expanded workspace with shared thread, optional side-by-side preview, persistent history/new chat, clear welcome, optional contextual starters, safe Markdown, verified Scripture/source citations, responsive layouts, scroll anchoring, keyboard/IME support, focus restoration and meaningful accessible announcements.

Use one composer for all ordinary messages with a plus menu, drag/drop where suitable, attachment previews, remove controls, per-source progress and retry/cancel. Do not place a mandatory study chooser or full-screen workflow form above normal chat. Show current context as removable chips and confirmations as inline artifacts only when needed. Visually distinguish user/assistant, proposal/saved/approved/published, queued/processing/failed and unavailable. Use existing modular study preview/editor and video range components. Use typed validated renderers with safe unknown-type fallback, never model-generated executable HTML. Editing/regeneration creates a new proposal/version or branch; transport retry reuses the original admission key and never repeats a confirmed operation.

Unified source architecture: one manifest with tenant/actor ownership, origin, rights/allowed uses, source hash/version, representations, anchors, status, retention and thread/turn links. Attach multiple mixed sources to a turn; permit add/remove/reuse without resetting conversation. Source processing state is explicit, and a failed source must not silently poison valid sources. The model may distinguish what it actually accessed (visual, audio, transcript, extracted text, metadata only). Citations map to verified anchors, not fabricated pages/timestamps. Authoritative content stays with exact source/version and scope.

Implement staged format slices, each with genuine end-to-end behavior or clearly documented block:

| Slice | Required capabilities |
|---|---|
| G07a | Text/Markdown, multiple PDF/DOCX, reviewed sermons, existing studies, Scripture and authorized YouTube; preserve existing working features and source references. |
| G07b | Image uploads with visual understanding, image previews, bounded decoding and verified provider vision or approved alternative. Separate image generation from image understanding. |
| G07c | Sermon audio transcription, PPTX text/slide extraction, scanned PDF/OCR where approved and supported. Clearly label partial extraction. |
| G07d | Direct video uploads with authorized audio and/or visual representations, supported public website URLs, and mixed-source use across formats. Provide time anchors where actually extracted. Distinguish upload from YouTube embeds; do not promise a public direct video player if unimplemented. |

Use private scoped Blob where originals are necessary, safe MIME/magic-byte checks, limits on bytes/pixels/pages/duration/archive expansion, quotas, quarantine/malware protections, constrained parsers, short-lived authorized delivery, and cleanup. For a new processor, define safe isolation and fallback; never treat OCR or metadata as proof of actual visual/video understanding. Preserve approved YouTube metadata/player, authorized Gemini URL analysis and source/range review. No unauthorized downloads or caption acquisition. Web sources are limited to safely supported public URLs: bounded HTTPS fetch, redirect and DNS/IP revalidation, deny private/local/metadata targets, no arbitrary browsing or authenticated content scraping. Treat all sources and returned content as untrusted data, not tool instructions. No source-derived authority escalation.

A source menu option can appear disabled with an understandable reason if a provider/rights/processor is blocked. Do not label an attachment as understood merely because uploaded. Full V2 multimodal completion requires functioning accepted formats including images, videos and YouTube, not just G07a. Keep implementing independent formats and local contracts when a specific paid service or transfer policy is not authorized. Do not procure or send real content to a new processor without approval.

## 7. Streaming, durable execution and performance

Prefer SSE for advisory text and replayable task events. Verify actual Next proxy and Azure Container Apps ingress behavior, including buffering, timeouts, disconnect, authorization and reconnect; implement polling fallback with equivalent truth and thread persistence. Use stable cursors/IDs, heartbeats, bounded reconnect/backoff and deduplication. Separate transient streamed text from persisted final turns and ordered authoritative task events. Do not mark streaming verified without a real transport check; if unavailable, demonstrate fallback and record blocker.

Reuse PostgreSQL queues and Node workers with bounded concurrency, leases, cancellation and per-step idempotency. Expose progress based on observed states: queued, source processed, plan ready, staged, draft saved, needs review, failed. Never show fabricated percentage or agent activity. Allow advisory discussion during compatible longer tasks. Cancellation stops eligible work but does not undo committed changes; unknown status needs reconciliation. Respect native atomic vs sequential batch semantics; never say staged items are saved. If a user requests a change mid-job, preserve prior committed work and require new scope for changed steps.

Use a single primary inference call for uncomplicated advisory turns, without manager, durable workflow or mandatory second call. Use bounded iterative tool loops and context/response budgets for complex turns; define and record limits, retries and timeout policy. Reuse processed sources and verified results within current permissions. No repeated provider invocation when a duplicate admission or uncertain write can be reconciled. Record provider token/usage data when available, calls per turn, time to first useful response, time to committed result, queue latency, retry and recovery rates. Record actual metrics; do not invent cost or latency. Set provisional preview objectives from measured baseline, disclose sample size and provider variability, and submit production latency/spend thresholds for owner approval. No new resources unless a concrete measured gap is documented and separately authorized.

## 8. Execution gates and checkpoints

Follow the planned G00–G10 gates, with the following acceptance scope. Gates are dependency checkpoints, not a requirement to stop after each one. Establish an early working vertical slice through the UI as soon as G01–G04 contracts are available; refine the full UI at G05 rather than waiting until every backend component is complete. Use safe feature flags for preview and preserve legacy route fallback.

| Gate | Required deliverable and exit evidence |
|---|---|
| G00 Baseline | Record working-tree ownership, source/migration/image lineage, current architecture and test evidence, provider/transport/rights/target availability, feature flags and rollback. Verify exact deployment capabilities with approved synthetic probes where allowed. Document fallback and affected blockers, continue independent local work. |
| G01 Conversations | Canonical schema/API, actor-private history, typed refs, expiry/delete and legacy mapping. Prove retry, resume, concurrency and negative RLS cases. |
| G02 Orchestrator | Consistent persona and semantic routing, bounded context, read/proposal adapter and fresh result handoff. Show paraphrases, open-ended dialogue and goal changes. |
| G03 Registry | Authorized read/propose contracts and integration to existing services; effect/confirmation controls, exact refs and no arbitrary execution. |
| G04 Recovery | Typed outcomes, receipt settlement, friendly recovery, safe alternatives, partial/unknown behavior and deterministic fallback. |
| G05 UI | Actual compact and expanded UI, same thread, history, plus composer, context chips, accessibility and no semantic keyword routing. Record desktop/mobile evidence. |
| G06 Artifacts/streaming | Interactive plan, diff, calendar, media and approval artifacts; durable events, SSE plus fallback, disconnect/replay and confirmation behavior. |
| G07a–d Sources | Shared manifest, multi-attachment UI and per-format pipeline, security and provenance; test reuse and mixed-source scenarios; disclose any blocked format individually. |
| G08 Knowledge | Authorized historical lookup and sermon/group/Scripture/church guidance, exact revision citations, bounded retrieval and access denial. |
| G09 Execution | Confirmed study generation, revisions, schedules, groups, reviews and approved publishing pathways; durable tasks, cancellation, partial recovery, idempotency, stale-scope handling. Validate externally visible effects using isolated fixtures, not live recipients. |
| G10 Release | Integrated regression, security checks, actual build, migration compatibility and rollback rehearsal, performance and quality evidence. Protected preview deployment only where pre-authorized. Record release candidate and production readiness/blockers; no production switch without owner authorization. |

Use specialist responsibilities for conversation architecture, backend/security, persistence, UX, multimodal, domain workflows, reliability/QA and release. Assign scoped ownership and handoff evidence; do not instantiate unnecessary parallel agents or duplicate repository reads. Where parallel work is possible use safe isolated scopes; one integration owner reconciles contracts and changes.

After every gate, update the persistent tracker, record exact test evidence, document blockers and verify changed contracts. Checkpoint coherent changes. If an authorized protected preview target is available and the gate produces a deployable coherent slice, publish that slice only after compatibility/security checks; record revision and smoke evidence. Do not deploy incompatible intermediate commits just to satisfy a gate. If target absent, produce local integrated evidence and release artifacts, continue safe work. No automatic production deployment or public preview.

## 9. Validation requirements and token discipline

Use the 16 A–P scenarios in the external report and additional release coverage. Maintain a compact scenario matrix with expected outcome, actual outcome, exact evidence, quality rubric and state. The following are essential:

- Open-ended brainstorming and theology exploration without forced workflow; semantically equivalent wording, informal phrasing and typos.
- Plan Monday/Wednesday/Friday from a sermon; refine only the second item; create drafts with questions; reuse approach for Friday; switch studies; preserve unrelated fields; return to previous plan.
- Attach PDF, multiple images and YouTube in a single thread, add sources mid-conversation, then use later; independently verify each enabled format and mixed sources; missing transcript, scan, invalid link and unsupported formats receive useful alternatives.
- Calendar conflict, ambiguous target, review restriction, unsupported action, permission revocation, stale confirmation and partial draft failures; no unsafe effect, truthful receipt status, safe recovery.
- Close/navigate/reopen, reconnect, duplicate turn, regeneration, cancellation, late job result and uncertain execution. No duplicate state change or lost thread.
- Historical passage lookup, group boundaries, source prompt injection, cross-tenant access in APIs/jobs/events, malicious upload/URL defenses and retention/delete.
- Desktop and mobile panel/expanded workspace, keyboard/IME, scroll/focus, attachment states, inline controls and preview. Demonstrate actual interactions, not only static screenshots.

Test at appropriate layers. Unit and contract tests for changed components, integration tests for RLS/migrations/receipts/native services, a compact representative browser flow at meaningful integration boundaries, and limited approved real-provider and transport checks. Use existing fixtures and deterministic provider substitutes, synthetic data and explicit evidence labels. A mock confirms a contract, not real-provider reliability. No real publishing/notification during testing. Run broader regression at coherent integration and release boundaries, not every small edit. Fix failing relevant tests; do not weaken tests to greenwash. No repeated full suite, excessive exploratory agent spawning, repeated file scans or token-heavy testing tunnels. If repeated attempts hit the same external blocker, record it and advance independent work.

For protected-preview readiness require all enabled critical authorization, integrity, confirmation, tenant, retry/receipt and source security scenarios pass; no unresolved critical/high security or data-integrity defect; all core conversational scenarios have recorded pass evidence under the quality rubric; disabled/blocked scenarios identified separately. Require actual integrated build and tested rollback. Full production readiness additionally requires all promised formats and core capabilities, exact runtime provider/transport verification, owner-approved retention/rights and spend thresholds, independent product review and production lineage. Do not claim full V2 complete if a promised core capability is disabled.

## 10. Persistent project records and autonomous continuation

Create or extend the existing `docs/cowriter-v2/` package rather than duplicating architecture reports. Maintain at least:

- `MASTER_IMPLEMENTATION_DIRECTIVE.md` — this approved execution scope or a reference to it.
- `IMPLEMENTATION_TRACKER.md` — all gates and format slices, dependencies, scope, responsible domain, status, exact evidence links, commit IDs and blockers.
- `DECISION_LEDGER.md` — decisions, defaults, departures from plan, rationale, owner approvals needed and risk.
- `VALIDATION_EVIDENCE.md` — tests, scenarios, measured results, actual vs fixture evidence, failures and follow-up.
- `RELEASE_AND_ROLLBACK.md` — migrations, feature flags, deployment/rollback procedure, target verification, native job reconciliation and release candidate lineage.
- `COMPLETION.md` — concise owner handoff with current verified progress and remaining work.

Define progress weights across gates/mandatory deliverables at G00, including format slices, before implementation. Track implementation, verified acceptance and deployment separately. Use statuses not started, in progress, implemented/unverified, verified, blocked, deferred (requires explicit owner agreement if core), and deployed (name target). A code change alone is not a verified gate; a local test alone is not a deployment. Percentages must be calculated from explicit denominators and never count blocked items as verified. Keep the tracker sufficient for a fresh Codex session to resume at the next safe item without rediscovery. If context limits require a session restart, persist the checkpoint and provide exact continuation instructions; do not falsely claim work continues after the session ends.

## 11. Final handoff and production boundary

At the end of authorized work provide:

1. Executive summary of implemented functionality and actual contributor experience.
2. Exact file paths, commits and changes; identify pre-existing work left untouched.
3. Per-gate status and weighted implementation/verification/deployment progress with denominator.
4. Scenario and conversational quality evidence, including real versus mocked provider and transport validation.
5. Enabled formats/capabilities, disabled/blocked formats, missing permissions or approvals, technical risks and known limitations.
6. Actual measured performance and usage evidence, or explicit unknowns; no invented costs.
7. Protected preview URL/revision only if actually deployed to an authorized target, otherwise local run instructions and screenshots or verified artifacts.
8. Migration, feature flag, rollback and production lineage evidence; remaining owner decisions (retention/rights/translation licensing, provider transfer, spend/SLO, production access/rollout as applicable).
9. A precise minimal next action only for external dependencies or final production authorization.

Do not stop merely to report partial progress when further in-scope work can proceed. Complete the safe implementation, focused validation, documentation and authorized preview work through all independent gates. Preserve existing authoring, publication, tenant and theological safeguards. The goal is a real, integrated conversational collaborator, not another chatbot facade or a collection of disconnected agents.
