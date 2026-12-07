# Requirement tracker

Progress weights and gate credit are in the [implementation tracker](IMPLEMENTATION_TRACKER.md). The December 6 owner directive supersedes dedicated UAT and preview infrastructure, owner-only access, parallel versions, cohort flags and separate hosted-preview acceptance. The release uses the existing production services and an immutable image rollback. The original functional scope and independent human evaluation remain applicable.

| Requirement | State | Evidence or remaining work |
|---|---|---|
| Default conversational entry | Deployed | Normal contributor Studio launcher enters V2. Earlier work remains readable inside V2. Public shell, route and Entra entry verified. |
| Tenant and actor isolation | Implemented and locally verified | Restricted PostgreSQL, wrong-tenant denial and expired MFA denial in the production authentication path. |
| Persistent private threads | Implemented and locally verified | Ordered history, re-open, deletion/retention, same-ID retry and actor RLS. |
| Conversational guidance and semantic intent | Live verified in part | Live brainstorming, historical search, weekly planning and sparse refinement. Signed-in replay and human evaluation remain open. |
| Plan version and one-day refinement | Live verified and deployed | Exact version restore and date or position patches preserve omitted fields and other days. The final live refinement succeeded without a manually selected plan. |
| Calendar alternatives | Implemented and locally verified | Current series dates, no competing titles, fresh alternatives and locked confirmation recheck. |
| Source-aware retrieval | Implemented and locally verified in part | PostgreSQL study range, topic and KJV search plus reviewed sermons. Broader relevance, versioned summary and decision pinning remain open. |
| Incremental text | Implemented and locally verified | Proxy flush, polling, reconnect, cancellation and stable turn IDs. Actual hosted authenticated SSE and time to first useful response await evaluation. |
| Artifact and confirmation integrity | Implemented and locally verified in part | Exact revision/digest, queue receipt and rollback worker compatibility. Complete artifact navigation and specialized operations remain open. |
| Text/Markdown/PDF/DOCX/PPTX | Implemented and locally verified | Composer extraction, tight limits, anchors and partial failures. |
| Images | Live verified | Azure grounded two-image discussion and a short scanned heading. |
| Structured scanned-PDF OCR | Deployed and partially live verified | Azure recognized a synthetic page under operator authorization. The app identity reached the provider. Signed-in multi-page extraction and draft evidence reuse remain open. |
| Uploaded audio | Live verified at provider boundary | Azure Speech returned timestamped phrases. Browser and hosted provider integration are tracked separately. |
| Direct video | Implemented and locally verified in part | Timestamped stills or six visual samples and separately transcribed audio for bounded MP4/WebM. Long durable media jobs and continuous visual timeline remain open. |
| YouTube transfer and playback | Live verified in part | Approved Gemini segment analysis and previously validated player. V2 hosted attachment-to-study scenario remains open. |
| Source-grounded draft creation | Scripture-first live verified and deployed | Three synthetic complete native revisions retained the accepted plan and verified KJV digest. Reviewed-source handling remains separate. Signed-in production and human content acceptance remain open. |
| Oversight and effects | Implemented and locally verified | Exact group distribution and independent approval preceded a synthetic local publication receipt. Production publication and external notification delivery were not exercised. |
| Release rollback | Implemented and locally verified | Immutable prior images retained, checksummed additive migration, previous worker consumed newly staged jobs in restricted scratch DB. |
| Human review | Core owner acceptance recorded | All nine evaluated production core workflows passed. Independent pastoral and mixed-source draft acceptance remain open. |

## December 6 acceptance scenarios

| Scenario | Evidence |
|---|---|
| A. Transient response loss | Unit test retries inside the original turn. Browser verification covers broken transport, same-turn recovery and cancellation. |
| B. Date and status lookup | Restricted PostgreSQL and synthetic Azure selection exercised date/status lookup and study content retrieval. |
| C. Prepare a section revision | Azure selected Closing Prayer by exact title. Restricted PostgreSQL validates and stages a scoped section proposal. |
| D. Apply exact revision | Restricted PostgreSQL verifies natural approval, a single durable receipt across replay and button confirmation, and untouched unrelated sections. Azure independently selected the exact digest. |
| E. Contextual follow-up | Azure selected the discussion section after the prior edit. The stored authorized study focus drives subsequent turns. |
| F. Attachment admission | Browser exercised text, Markdown, PDF, Word, PowerPoint, image and bounded MP4. An ordinary upload proceeds without separate attestation. YouTube analysis keeps its provider-specific authorization. |
| G. Visual experience | Browser captures for compact and expanded desktop, attachment menu, mobile and the revision card. The revision screenshot uses a synthetic response fixture. |
| H. Unauthorized editing | Restricted PostgreSQL covers cross-contributor and cross-tenant access. Revision save still requires content editing capability and assignment. |
| I. Date/title discrepancy | Restricted PostgreSQL verifies conflict facts and focused clarification. |

Hosted contributor conversation, streaming and independent pastoral acceptance remain open. Context can review or edit assigned studies. Structured quizzes and matching items still use their dedicated editing flows. The Scripture picker places a reference in the message for resolution.

## Structural authoring and horizontal capability parity

| Application operation | Conversational implementation and boundary |
|---|---|
| Search/review existing study | Authorized assignment-scoped date, title, topic, passage, audience, group, status and edits; unique matches include stable component references. |
| Create draft | Confirmed direct empty drafts and existing source-grounded batches both use native study creation services. |
| Title, audience, preview, rewrite, restructure | One exact private revision, with typed metadata and component operations. |
| Add, update, remove, move, reorder, split or combine components | Stable IDs or unique exact titles; coordinated add/update/remove/move operations for existing supported types. Split/combine are composed operations. |
| Bible research, reading, memory verse | Existing verified KJV lookup; references are validated, and the featured verse must occur in the primary verified reading. |
| Questions, explanations, illustrations, application and prayer | Typed teaching blocks with a shared current-revision check. Structured quiz and matching use the native content schemas; unverified references are rejected. |
| Revision history, compare, restore | Reads exact versions of the same authorized study; restoration creates a new audited draft and preserves current distribution. |
| Images | Lists authorized study assets, proposes existing image attachment or removal, and stages a confirmation-bound native image generation job when configured. |
| YouTube and video | Existing conversational analysis and preview retained. A verified candidate can be bound at confirmation and added or replaced through a private revision. Native review remains required. Move and removal use structural edits. |
| Weekly planning and refinement | Existing plan tools and confirmed generation remain available. |
| Calendar, groups, review and publication | Registry discovery preserves native availability checks. Direct publication remains dependent on deployment configuration and existing approval. |
| Unbound media, sensitive and externally visible operations | Binding uses the native policy and remains part of the confirmed revision. Identity, billing and external delivery retain their existing authorization surfaces. |

| Scenario | Acceptance evidence |
|---|---|
| A/B/E Natural resolution, targeted edit and follow-up | Previous production release evidence for date resolution and targeted section edits is retained. New fixture proves remembered study context across a structural save and restoration. |
| C/D/F/G Structural request, exact application, coordinated scope and ordering | Live synthetic Azure and restricted PostgreSQL committed one revision with the overview, move and prayer. The unrelated discussion block stayed byte-for-byte identical. Additional add/update/remove combinations share the same checked contract. |
| H Previous revision | Restricted PostgreSQL restored the predecessor as a new revision and compared the payload. Azure proposed the restoration. |
| I/J Authorization and concurrent editing | An unassigned contributor could not see the draft. A stale structural proposal received a 409 after a native concurrent edit. |
| K/L Domain expansion and cross-domain plan | Fixture-driven application test discovers a managed group, runs the real scoped lookup, and stages a plan from it. Azure discovered the domain and executed the group lookup but reached its call budget before staging the plan. |
| M New domain | Registry unit test covers a test-only domain and uses its verified read result without changing the orchestrator. |
| N/O Unsupported and budget recovery | Focused tests verify no effect, retained bounded discovery, and advisory continuation. |
| P Security and governance | Existing restricted role RLS, church and actor isolation, independent approval and publication policies remained exercised. No authorized live content was delivered externally. |


## Operational requirement inventory

The inventory has 40 individual requirements from the existing scope. Verification and deployment marks overlap. The whole-gate denominator is tracked separately. A production deployment or an anonymous routing check does not establish signed-in authoring acceptance.

| Measure | Count | Percentage |
|---|---:|---:|
| Implemented | 32/40 | 80.0% |
| Locally verified | 32/40 | 80.0% |
| Live-provider verified | 18/40 | 45% |
| Production-verified | 8/40 | 20% |
| Deployed | 31/40 | 77.5% |
| Awaiting human acceptance | 2/40 | 5% |
| Blocked | 3/40 | 7.5% |
| Not implemented | 3/40 | 7.5% |

I implemented · L locally verified · V live-provider verified · P production-verified · D deployed · H awaiting human acceptance · B externally blocked · N not implemented in full.

| ID | Requirement | Marks | Evidence or dependency |
|---|---|---|---|
| R01 | Default Co-Writer entry and public routing | ILPD | Verified HTTPS and deployed entry |
| R02 | Tenant and actor isolation | ILD | Restricted PostgreSQL, cross-actor denial and MFA gate |
| R03 | Private threads, history, deletion and retention | ILD | Canonical thread checks |
| R04 | Lightweight theological conversation | ILVPD | Single-call local scenario and live theological response |
| R05 | Managed-group weekly planning | ILVPD | Scoped group lookup and staged three-day plan |
| R06 | Mixed-source weekly plan | ILVD | Both source citations and live source-grounded plan |
| R07 | Direct blank private drafts | ILVD | Signed confirmation, native draft receipt and replay |
| R08 | Calendar conflicts and alternatives | ILD | Authorized calendar and occupancy checks |
| R09 | Weekly plan versioning and individual day edits | ILVPD | Production regression traced; live patch preserves the other days. Owner accepted the evaluated authoring path. |
| R10 | Structural study edits and exact application | ILVPD | Persisted modular revision with unchanged unrelated block |
| R11 | Study version comparison and restoration | ILVD | Native history and new revision restored from predecessor |
| R12 | Bounded continuation and duplicate prevention | ILVD | The worker continued under the same task and turn ID after a three-call boundary. Live Azure staged a two-day group plan. Hosted authenticated task telemetry remains open. |
| R13 | Discovery and domain registration | ILVD | Fixture extension and live group discovery or selection |
| R14 | Church guidance lookup | ILD | Authorized church teaching profile |
| R15 | Verified KJV citations and reference validation | ILVD | Native KJV service and grounded Azure planning |
| R16 | Incremental text, cancellation and same-ID replay | ILVD | Local browser and earlier provider stream checks |
| R17 | Signed-in production conversation and streaming acceptance | B | Owner accepted the signed-in authoring journey. The original combined row stays open for authenticated incremental streaming evidence. |
| R18 | Text, Markdown, PDF and DOCX evidence | ILD | Browser and source anchors |
| R19 | PowerPoint text evidence | ILD | Focused extraction and browser fixtures |
| R20 | Scanned PDF structured OCR | ILVD | Two synthetic page images recognized by Azure, anchored evidence retrieved in later turns, and fixture replay produced a saved source-grounded private revision. Combined signed-in production replay remains open. |
| R21 | Multiple image understanding | ILVD | Native validated previews and live Azure image evidence |
| R22 | Short audio transcription | ILVD | Timestamped phrases through the configured provider |
| R23 | Short direct-video audiovisual evidence | ILD | Bounded MP4 and WebM sampling and audio |
| R24 | Durable long audiovisual timeline processing | N | Requires a durable media pipeline beyond current bounded processing |
| R25 | Authorized YouTube analysis and playback representation | ILVD | Existing Gemini evidence and native source lifecycle |
| R26 | Unbound analyzed YouTube placement into a private draft | ILVD | Confirmation binds source and saves a review-pending excerpt |
| R27 | Attachment rights and provenance rules | ILD | Private source admission and native media restrictions |
| R28 | Managed group assignment | ILD | Native permissions and confirmed outcome |
| R29 | Submission for review and approval state | ILD | Independent approval and authorized review workflows |
| R30 | Group-specific conversational publication | ILD | Exact group distribution, independent approval and synthetic group publication receipt. |
| R31 | Historical study and reviewed-sermon retrieval | ILVD | Owner accepted historical-study retrieval in production. The separate reviewed-sermon branch was outside that evaluation. |
| R32 | Persistent conversation summary and pinned decisions | N | Bounded, versioned objective references and older plan pins are verified locally. Explicit typed pins for decisions across domains remain incomplete. |
| R33 | Website public-text capture | ILB | Local allowlist tests passed. Production has neither the capture enable setting nor any approved hosts configured. Owner must identify exact public plain-text or Markdown hosts to enable. |
| R34 | Coordinated deployment baseline and readiness | ILPD | Immutable prior images, health and rollback verification |
| R35 | Private source-grounded draft batch | ILVPD | Live three-draft native worker receipts, with accepted plan and verified KJV evidence. Owner accepted the evaluated authoring path. |
| R36 | Mixed-source generated draft quality acceptance | H | Owner or pastoral evaluation pending |
| R37 | Independent conversational acceptance | P | Owner independently accepted all nine evaluated production core scenarios. |
| R38 | Independent theological and pastoral acceptance | H | Appropriate human reviewer required |
| R39 | Complete accessibility acceptance | N | Representative desktop, tablet and mobile checks are available |
| R40 | Production SSE behavior during revision and replica transitions | B | Requires authenticated hosted streaming evidence |


### Authenticated owner regression and release criteria

Owner evaluation verified brainstorming, historical research and a proposed plan in production. It exposed three pre-dispatch refinement failures and two source-gated draft attempts. Those were failed full-journey criteria even though their isolated services previously passed. The corrected release was verified with Azure and restricted synthetic PostgreSQL through complete native revisions, exact collateral preservation and a subsequent saved-study edit. The owner subsequently passed all nine core scenarios. Production streaming and separate non-core criteria remain open.
