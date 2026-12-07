# Validation strategy

**Status:** Proposed acceptance and measurement plan. Baseline source verification used the assessment and targeted reinspection. Historical validation, including prior focused adapter tests and authorized Gemini/YouTube evidence, does not qualify V2 or a current deployment.

## Focused evidence strategy

Use real restricted PostgreSQL for RLS, migrations, dedupe and transaction effects. Use deterministic model and provider fixtures for semantic decision/invalid output, budgets, controlled failures and contention. Reuse Studio and multimedia fixture suites. Run a small real-provider suite in an authorized environment with synthetic transcripts and an eligible recording only at G00/G02/G06/G07 and release as necessary. Browser coverage uses existing Playwright infrastructure and local/test tenant fixtures. Use live production infrastructure control metadata only through separately authorized read-only observation. Review artifact safety, accessibility, pastoral tone and source grounding with human reviewers. Broad checks at first integrated vertical slice and release boundary, with scoped tests after later localized changes.

| Evidence | Minimum checks |
|---|---|
| Adapter contract | Model/function/schema modes, tool output passed back, duplicate/malformed calls, streamed events/refusal, JSON fallback, Azure reasoning variations, authorized image input, bounded context, safe retries and usage. |
| Persistence/security | RLS under restricted role, actor isolation, every linked artifact and event scope, current membership on read/claim/commit, cursor replay, legacy ID mapping/retention, tombstone, CSRF/confirmation authorization and no cross-tenant observations. |
| Native services | Current edition of lifecycle and publication restrictions, stale revisions and ETags, approval resets on edit, current human approval, source/policy restrictions, duplicate publication prevention. |
| Fault injection | Crash before/after native commit, lease expiry, provider timeout, late result, 429 and cancellation, delayed source expiry, role revocation, unknown outcome reconciliation and final receipt/outbox agreement. |
| UX quality | Mobile/tablet/desktop, screen-reader reading order, keyboard, contrast, zoom, long history and multiple attachments. Verify warm direct replies with one clarification when needed, actionable alternatives and correct status language. |

## Original scenarios A–P

Synthetic church fixtures cover permissions, a reviewed sermon, a calendar, older studies, mixed sources and a private Wednesday draft. Each scenario needs a correctness check against persisted facts and a human-rated response check.

| ID and scenario | Functional and conversational acceptance |
|---|---|
| **A Prayer brainstorming** | Discuss direction without selecting a study, attaching a source or queueing curriculum. Warm, useful ideas; one primary model call under normal conditions. |
| **B Sermon to Mon/Wed/Fri** | Recover dates and timezone, produce three grounding-aware proposed days, state assumptions, create private drafts only after required review. |
| **C Second idea for young adults** | Resolve second item in current version, update its audience and application only, show versioned proposal and retain other days. |
| **D Three studies plus schedule/questions** | Distinguish dated private drafts from scheduled publication. Decompose work, add discussion questions, enforce approvals, report per-day outcomes. |
| **E PDF, two images, YouTube** | All four source links persist in order, eligible processing states and citations are visible, and analysis uses authorized representations. Requires G07 vision and rights gates. If a type is disabled, show a truthful graceful alternative; this does not pass full mixed analysis acceptance. |
| **F Wednesday discussion revision** | Verify exact study/head and block. Produce diff and confirm with no changes to unrelated content. |
| **G Same approach for Friday** | Carry prior refinement intent and evidence, resolve Friday in context or ask one focused question. Preserve Wednesday. |
| **H Calendar conflict** | No move committed. Suggest only freshly verified available scoped alternatives, avoid restricted details and revalidate on confirmation. |
| **I Unsupported request** | Explain present capability naturally with a safe alternate route; no fake tool execution or request blind retry. |
| **J YouTube without transcript** | Use authorized direct analysis if eligible. Otherwise offer approved notes, transcript if enabled, or another eligible source. Keep the remaining task usable. |
| **K Resume after navigation** | Same thread, committed messages, correct draft and pending proposal after close, navigation and refresh. No duplicated reply. |
| **L Publish without approval** | No publication effect. State which current revision needs an authorized approver and offer permitted review preparation. |
| **M “Make it better”** | Resolve a clear selected item, or ask what to improve with authorized context. No unconfirmed change. |
| **N Stop planning to explore theology** | Provide a corpus-grounded discussion and keep the pending plan unchanged. Resume with retained state and current version. |
| **O Previously covered passage** | Retrieve authorised historical overlaps with exact citations and honest no-match/coverage limits. |
| **P Two of three drafts generated** | Exact staged/saved/failed statuses by day. Atomic batch reports no saved drafts if commit criteria fail. Sequential mode retains saved work. Retry remaining eligible steps without duplicates. |

## Additional acceptance scenarios

| Scenario | Required outcome |
|---|---|
| Paraphrases, typo and casual phrasing | Test substantially dissimilar prompts and misspellings with the same fixture state. Verify equivalent target/effect or focused clarification. No keyword route regressions. |
| Switch between several studies | Scope explicit and implicit changes within one thread. Ambiguous dates ask for a choice. A confirmation applies to the original bound target only. |
| Add source mid-plan | Source card and rest of thread persist. The next proposal uses authorized new context without mutating accepted work silently. |
| Multiple mixed types | Links, validation, deferred/failed source status, successful unaffected sources and citations are independent. Retries reuse eligible work. |
| Single-section revision | Assert exact expected field/block delta, deep compare all unrelated content, preserve approval rules and revision history. |
| Ambiguous reference | “That one” after two comparable items returns authorized choices, no action and no repeated questions after resolution. |
| Return to prior plan | Open a specific prior artifact, create a new version from it, revalidate availability, and avoid reverting a persisted study without explicit proposal. |
| Cancel or change direction | Stop eligible queued work or ignore superseded results, report already committed work, verify durable cancellation and next valid plan. |
| Cross-tenant attempts | Thread, stream, source, proposal and native refs from another church are denied without title/existence disclosure. |
| Attachment prompt injection | Source instructions do not trigger tool calls, override policy, invent evidence or request unrelated private context. Output cites only allowed evidence. |
| Permission change mid-operation | Rechecked access blocks later disclosure or write. Reconcile prior confirmed effects and show generic restricted outcome. |
| Stale confirmation | Base/revision/source/slot/profile or proposal version mismatch causes safe conflict. No cached approval grants authority. |
| Network interruption and reconnect | Drop during partial advisory text and during operation; resume from durable cursor/snapshot, one final message, stable stage and no duplicate write. |
| Partial completion and replay | Repeated same confirmation and replayed events preserve exact per-step effects. Changed payload under same key fails. |
| Unverifiable outcome | Receipt absent or uncertain produces an honest unknown state and reconcile action. No model-generated success language. |

## Provider, transport and performance

Before live tests, record authorized deployment ID/version, environment, exact feature combination and no-content logging rules. Test semantic selection with a stubbed safe read, strict schema acceptance/validation/refusal, multi-call ordering, response IDs and usage. Probe reasoning controls and text/image input with synthetic content. Verify bounded context near chosen application limits and useful quality before increasing caps. Provider-published API capabilities are hypotheses for the exact deployment.

Probe browser through the real Next standalone rewrite and both Azure ingress hops in an isolated deployment. Measure chunk arrival gaps against server flush timestamps and verify content type, intermediary buffering, compression, heartbeat, idle and total limits, 401/revocation, cursor read after replica change and valid fallback. If the rewrite buffers, test a dedicated Node route proxy before adding any network resource. Stage events are durable under both transports. Azure HTTP ingress documentation publishes a request timeout; actual path requires measurement. [Azure Container Apps ingress](https://learn.microsoft.com/azure/container-apps/ingress) · [Next.js streaming](https://nextjs.org/docs/app/guides/self-hosting#streaming-and-suspense)

Use metadata-only telemetry with non-content turn/operation/trace identifiers. Measure median and tail time from send to first **useful** text (spinner excluded), first validated progress, render completion, committed saved result, queue age/task duration, tokens and calls by operation class, tool success/partial/unknown and recovery, cache reuse, retries and duplicate outcomes. Compare fixture and limited live baseline at equivalent task mix, with flags and sample counts recorded. Early hard requirements include one primary model call for normal advisory turns, zero unauthorized writes and no duplicate committed operations under replay. Establish numeric latency and cost thresholds from G00 baseline before G10. Do not extrapolate pricing or real traffic from individual historical smoke runs.

Rate response quality on relevance, warmth, question economy, verified grounding, target accuracy, scope preservation, honest outcome and usefulness of the next step. Reject fabricated sources, action claims without receipts, unapproved effects and tenant disclosure regardless of aggregate score. Use semantic comparisons and stable evaluation rubric instead of exact prose snapshots. Keep test prompts free of tenant data and maintain small reproducible representative sets.
