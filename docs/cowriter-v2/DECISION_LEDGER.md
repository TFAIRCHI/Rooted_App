# Decision ledger

The December 6 owner directive replaces the historical protected-preview decisions below. The V2 launcher is the regular production entry for contributors, with no version-selection flag or alternate Co-Writer experience. Use existing production Azure resources. Existing editor, approval and delivery policy remain in place. Use the prior immutable images for rollback and leave the additive schema applied. [Production release record](RELEASE_AND_ROLLBACK.md)

| Decision | Rationale and follow-up |
|---|---|
| Keep the shared dirty workspace and isolate database work | G00 recorded the existing files and source HEAD. V2 additions sit beside pre-existing multimedia, content and publication work. The separate serving release lineage needs reconciliation before a protected migration. |
| One semantic orchestrator with strict parsing and a server-owned menu | Use the existing Azure Responses integration, one call for ordinary turns and at most two capability requests and three inference calls per turn. Legacy guided workflows run independently. V2 passes authoritative observations into the next model call and sends reviewed plans directly to the existing day worker. |
| Admission budgets and snapshots | Charge a conservative 82,000 tokens at admission against the existing church budget and settle using reliable reported usage. Use existing daily admission limits, 18 seconds per primary call, a 90-second interruption boundary and explicit retry. A lost response or uncertain provider usage stays conservatively charged. Actual provider cost needs an approved measurement. |
| Scope and retention | Thread access requires contributor access plus current workspace and AI grants. Confirmations expire after 15 minutes and bind the exact target and effect. Preview retention is configurable from 1–30 inactive days. Native history links do not import or extend legacy content. Image bytes are sanitized JPEG derivatives with a 24-hour expiry. |
| Existing service authority | Study retrieval stays within assigned workspace studies. Section diffs preserve unrelated content and support legacy field-only payloads. Group operations support additive draft assignment to a currently manageable group. Review creates one native request. Calendar moves and draft generation retain native approval and workflow boundaries. |
| Separate confirmation for durable creation | Reviewed notes, dates, teaching audience, exact church-local time and new series are visible before one explicit batch confirmation. Source-use attestation is recorded with the workflow receipt. No model can execute the confirmation action. |
| Limit conversational publication to approved congregation studies | A separate default-off flag exposes confirmable publication now or at the already-approved calendar time. The worker rechecks revision, approval and current authority. Group-specific publication and explicit notification delivery remain in Studio. |
| Media and rights | Reuse approved native YouTube evidence without downloads. Optional image vision uses an existing adapter under a separate flag, with provider verification and transfer approval outstanding. Website capture is limited to operator-approved HTTPS hosts, fixed DNS/IP, plain text/Markdown and no redirects. Trusted scanning and provider transfer terms are prerequisites for raw audio/video, and OCR needs a verified processor. |
| Rollout guard | Default V2 cohort, SSE, native sources, website, vision, draft batches, groups and review to off. Expose no new protected or production revision without its verified authority and candidate lineage. |

## Protected-preview continuation

| Decision | Rationale and follow-up |
|---|---|
| Reuse the exact Entra owner grant | Production V2 requires explicit owner-preview opt-in, contributor MFA, exact subject from the existing grant, workspace and AI permission, and a church allowlist. The ordinary launcher stays guided. Owner-mode review requests and publication are disabled at semantic and confirmation boundaries. |
| Stream advisory text and settle effects with receipts | Reuse Azure Responses SSE and a stable turn ID. Release complete advisory sentences from a recognized response prefix, label them as advisory and suppress recognizable effect claims. The heuristic is conservative and has no semantic guarantee. The terminal receipt supplies effect status. |
| Start visual formats with bounded derivatives | Render up to two scanned PDF pages or short-video stills client-side. Submit normalized images and preserve page or approximate capture anchors. Full video audio and scene analysis need a separate processing path. |
| Accept canonical PCM for initial direct audio | Validate the fixed mono layout and duration before admission, reserve budget transactionally and retain normalized excerpts. One process owns the in-memory input. An interrupted source times out and can be resubmitted explicitly. |
| Bind YouTube placement to existing authorized evidence | Treat Gemini ranges as source-version-specific, require native consent and use the official embed. Contributors adopt placements in Studio. |
| Require a designated isolated hosted data target | The existing apps serve production in single-revision mode. Reconcile candidate migrations and images against an isolated data target before admitting the owner. |

## Hosted preview and remaining implementation

- Prefer the existing Consumption environment and provider resources with a dedicated small preview PostgreSQL server. The observed production memory peak precludes assuming safe spare capacity. Separate preview identities, secrets, worker and init job bound the data and delivery surface.
- In isolated mode the migration runner substitutes a fixed preview role only on the dedicated database and records the effective checksum. The API and worker require that role and database. Seed fails closed on the wrong target or existing out-of-scope tenant.
- Resolve calendar conflicts at the series level in V2 while preserving shared dates across independent series and the legacy calendar. Alternative results include dates only. Confirmation rechecks occupancy and existing lifecycle checks. A separate legacy move may still create a same-series coincidence because the legacy shared-date policy remains unchanged.
- Resolve ordinal plan references through the saved plan, apply a sparse change and restore an exact authorized earlier snapshot. A bounded correction can respond to malformed output or use the explicit capability menu after a tool-input rejection. Keep Azure provider-level JSON mode off for the current deployment after the two failed probes.
- Prefer Azure Speech on the existing resource for authorized short PCM and decoded video audio. Use exact provider offset/duration and keep visual still anchors separate. Send only canonical PCM and normalized stills from direct video intake.
- Page OCR is a distinct representation under an explicit Azure Vision configuration flag. Store readable lines with page anchors and partial status. A processor failure retains the existing bounded visual fallback.

## December 6 decisions

- Keep the bounded three-call turn reservation. Retry transient failures within that envelope, respect the provider delay when it fits, and retain the existing conservative charge after unverifiable provider usage.
- Resolve studies within the church and current contributor assignment. Keep stable study focus only after a unique verified lookup or exact proposal.
- Classify natural revision confirmation with a separate model prompt containing only the current contributor text and pending digest. The transaction rechecks the immediately preceding proposal, its expiry, current head revision and existing editorial permission. Persist the new revision and confirmation receipt atomically.
- Record intentional ordinary attachment through its origin and authorization policy. Preserve legacy request compatibility and provider-specific YouTube authorization, plus the existing church transcription allowance and reviewed-source rules.
- Reuse the production frontend and API. The worker build and schema stay compatible because the change touches neither worker job formats nor migrations.

## Structural authoring and domain registration

- Share a validated registry and bounded semantic domain expansion. Record offered and selected capability names without content, plus known outcomes. Limit the final call to staged proposals.
- Keep the three-call reservation. A guessed tool qualified by a known authorized domain expands discovery without attempting to run that nonexistent tool. Offer recovery with retained domain and authorized resource focus after exhaustion.
- Treat coordinated structural edits as one exact payload preview and one audited native revision. Existing video review, image attachment bookkeeping, assignment, stale revision and approval rules are authoritative.
- Reuse the existing image worker queue. Image confirmation creates only a queue receipt; structural attachment is a separate, existing asset validation boundary.

## Adaptive execution decisions

Keep the three-request turn and existing token reservation. Expose selected frequently used authorized reads before discovery, allow a collected read step, deduplicate exact reads and provide the results to the next decision. Refresh checkpointed reads under current authority on the existing retry path. Reuse existing image and study generation workers for confirmed tasks. Create blank drafts and bind video sources atomically through native services. Beginning a private draft creates no publication or notification.

## Scripture-first source and rollout decisions

- Proposal version is the persisted plan turn. A sparse patch identifies the item by unique date, ordinal or exact title and preserves the other items. A JSON decision can be recovered from bounded wrapper or newline damage and still must pass the runtime schema.
- A Scripture-grounded workflow holds generated study prose separately from verified KJV source text. The trusted source is not treated as a reviewed sermon. The worker adds an authoritative Scripture block when modular model output omits it, and the normal native revision service independently verifies the reading.
- Retain one exact confirmation for generation and additional source-use attestation only for external source-grounded drafts. Preserve exact worker progress, cancellation, and idempotent confirmation. Install the backward-compatible worker before the API begins admitting Scripture-grounded jobs.
- Group-specific distribution stays an editable revision subject to independent approval. Publication rechecks the exact approved version and every group’s current authority. The existing group capability can expose group-only publication while the congregation-wide conversation setting remains disabled.

## Durable continuation and OCR reference boundaries

Automatic continuation is a single additional bounded phase. The originating turn keeps its ID and bounded read checkpoint. A worker claims only once, confirms the original session and current actor authorization, rebuilds private context, and refreshes authorized reads. A tool can stage a proposal but cannot confirm or commit it on behalf of the worker. This avoids duplicate effects after process loss. The existing independently confirmed draft worker remains responsible for saving those drafts.

Scanned-page evidence keeps its page label. A numbered Bible-book prefix now requires horizontal spacing on the same line, so an OCR page heading ending in a number cannot be joined to the next Scripture reference.
