# ROOTED TOGETHER | MEMBER & CHURCH ADMINISTRATION V2
## Master implementation directive for Codex

**Version:** 1.0 | **Initial pilot:** Victory Baptist Church (`/c/victory-bc`)  
**Status:** Owner-issued implementation brief; visual designs, repository facts and environment decisions remain subject to the gates below.  
**Primary outcome:** A church-branded, responsive discipleship website with distinct Bible games, optional public gaming identities, church-specific leaderboards, content administration, and expanded Study Co-Writer workflows.  
**Operating mode:** Design first; staged deployment after every gate; incremental production releases; evidence-driven completion; no speculative architecture.

---

## 1. Instructions to Codex (read before any edits)

Act as the implementation lead for this initiative. Execute all approved, unblocked work in order, including specialist delegation, implementation, focused testing, deployment, documentation and recovery. Do not stop after creating a plan or after a routine successful subtask. Do not repeatedly request permission for decisions already specified in this document. Owner approval is required at the explicit design gate and for genuinely unresolved material decisions listed below; approval is not implied by this file. Do not bypass repository policy, deployment authorization, sandbox permissions, or external service approvals.

The application already exists. This is an incremental update, not a greenfield rebuild. Preserve its working routes, published content, tenant model, authentication, contributor access, SMS workflows, current Co-Writer functionality and existing production data. All implementation decisions must be grounded in repository evidence, approved design artifacts, or explicit rules in this specification. No invented routes, database tables, services, church information, credentials, or existing capabilities. No placeholder data in production. No changes to unrelated systems.

The term **gate** means a numbered release checkpoint G00–G17. A gate has fixed acceptance criteria, a release candidate, deployment, verification and a completion record. A gate is not complete until its required deployment is verified. Every gate must deploy a meaningful deliverable; discovery/design gates deploy a private documentation or prototype preview, not speculative production code. Functional gates deploy to the existing nonproduction environment and then to the approved production target under the release rules in §11. No gate may be silently skipped or combined to avoid verification.

Read this entire document once. Create the control files specified in §4. Thereafter use scoped packets and manifests, not the full project history, for each agent task. The overall scope is mandatory unless the owner explicitly changes it. The six games are independently gated releases. The term “agent” below primarily means a Codex development specialist; application runtime agents are separately specified in §9.

### 1.1 Resolution rules: no silent assumptions

1. **Established fact:** record source path and symbol, deployed configuration or owner decision. Reuse working behavior when consistent with this document.
2. **Specified default:** apply an explicit default here; record its requirement ID. Do not substitute an agent's preference.
3. **Unknown or conflict:** add a numbered entry to `DECISIONS.md` including evidence, options, impact, recommended option, and dependent requirement IDs. Mark affected work BLOCKED until resolved. Continue only independent, already-approved work; do not pass a blocked gate or promote dependent changes. Never infer approval from silence.
4. **Owner-only decisions:** new paid cloud resources, significant recurring costs, identity-provider or messaging-provider changes, external integrations, production access changes, destructive migrations, retention/legal policy, church brand assets/translation permissions, public exposure of member content, scope changes, and material design deviations. Obtain explicit authorization. Existing approved deployment processes may be used within their authorized scope.
5. **Technical discretion:** use existing coding conventions and repository-supported libraries for internal implementation choices that do not alter behavior, privacy, costs or contracts. Record consequential choices in an architecture decision record (ADR). Do not ask about routine code style.

If a capability already satisfies a requirement, verify it against the stated acceptance criteria, document the evidence, and reuse it. Never create a duplicate implementation just to satisfy a new proposed module name. Do not fabricate completion evidence or successful releases.

---

## 2. Product boundaries and non-negotiable requirements

### 2.1 Church first; platform second (BRAND-01)

On **every member-facing church homepage**, the church is the visible primary brand, not Rooted Together. Victory Baptist Church is the pilot, not a hardcoded global identity. Apply the same multi-tenant configuration to all church homepages and propagate the church's brand consistently through studies, games, leaderboards, community, personal growth and shared church pages. Platform administration remains Rooted Together branded; church administration retains a clearly identified church workspace. No changes to the global marketing homepage unless separately authorized.

- The top-left identity is the church's approved logo and church name, with church name dominant in size, placement and page title. Rooted Together appears only as a restrained “Powered by Rooted Together” footer attribution on member church pages. Do not use a competing platform logo or title in the header or hero.
- Use church-configured primary, secondary and accent colors, approved imagery, name, logo, optional welcome copy, optional typography from a supported set and accessible contrast tokens. If a church has no logo, display its name as a text wordmark; if no image is supplied, use a neutral non-identifying background. Never invent a church logo, photo, service time, sermon, color claim or affiliation.
- Church name, logo, browser title, social metadata, favicon where supported, section availability and share images must resolve from the active tenant. Use safe defaults for missing fields and cache by tenant. Do not leak assets/configuration across churches. Church attribution must remain visible on externally shared content.
- Admins may select only approved templates and theme controls. Avoid an unrestricted page builder. Validate color contrast; reject invalid or unsafe input and unsafe uploads. Church-specific previews must match production rendering.

### 2.2 Preserve the original value proposition (CORE-01)

Reading/listening to published studies stays accessible without registration or app installation. Casual games are playable anonymously without leaderboard enrollment. Existing study URLs, SMS links, scheduled delivery, audio, reactions and completion flows must continue working where present. Do not require membership or an account to access existing public content. Private journals, community content and church rankings require appropriate access boundaries. Do not equate website visits or game scores with spiritual maturity. No forced streaks, public spiritual rankings, or pressure-based copy. Church leaders retain approval authority for AI-generated content.

### 2.3 Scope map

| Domain | Required outcomes | Release gates |
|---|---|---|
| Member website | Church branding, desktop/tablet/mobile layout, latest study, archive, weekly journey, configured modules | G03, G04, G12 |
| Study experience | Scripture reference pane, audio enhancements, shareable verse cards, reading resume/completion, editorial quality | G04 |
| Gaming foundation | Optional profile/identity, secure membership, attempts, scoring, moderation and rankings | G05 |
| Six games | Six distinct, playable member experiences and six matching admin editors | G06–G11 |
| Content operations | Sermon journey, daily Scripture, memory verse, family guides, recap, notifications and scheduling | G12 |
| AI workflows | Co-Writer generation and review of weekly package; robust intent handling; no unapproved publication | G13 |
| Personal growth | Saved studies, private reflections/prayers, reading history, personal practice and memorization | G14 |
| Community | Prayer/answered prayer, testimonies, weekly discussions, group content, encouragement, private pastoral questions | G15 |
| Analytics | Privacy-aware engagement and publishing metrics, game performance and operational insight | G16 |
| Member AI & release | Grounded study/sermon Q&A, related Scripture, family help, weekly recap, audio overview and guided memory; full integration and rollout | G17 |

No external church calendar integration, new authentication vendor, native mobile app, payment/billing redesign, real-money prizes, or public cross-church competition is authorized by this directive. Use existing approved integrations if verified. Church calendar/events can display existing authorized data or manually curated events, not invented service schedules.

---

## 3. Mandatory specialist-agent operating model

Create a dedicated **development specialist registry** in the repository using its supported Codex agent mechanism. Discover the actual installed Codex version and supported project-level agent configuration, model options and delegation capabilities from local configuration/help and repository documentation. Do not invent agent syntax, names of models, or assume subagent support. If native specialist agents are unavailable, create equivalent role-scoped instruction files and execute role-separated work packets serially or through available supported sessions. Record which mechanism was actually used. Do not claim separate agents ran when they did not.

### 3.1 Specialist roster and ownership

Each agent owns one functional boundary. The orchestrator coordinates; shared changes require explicit contract review. Agent names below are stable role IDs, not required tooling syntax.

| Agent ID | Specialization and exclusive responsibility | Main deliverable / boundary |
|---|---|---|
| ORCH | Program orchestration, dependencies, decisions, acceptance and progress | Gate plan, approved scope, ledger; no unilateral scope expansion |
| DISCOVERY | Repository and Azure/deployment investigation | Evidence-based inventory, dependency map, release/rollback map |
| HOME-UX | Church-first member desktop/tablet/mobile experience | High-fidelity home designs, interactive navigation and responsive implementation |
| DESIGN-SYSTEM | Typography, tokens, spacing, components, motion, accessibility | Stable theme contract and approved component references |
| ADMIN-UX | Church admin dashboard, home builder, publishing and review workflows | Admin screen designs, shared editor shell, exact preview parity |
| STUDY-UX | Reading, Scripture overlays, audio, sharing and archive | Reading/listening flow and content consistency |
| GAME-DIRECTOR | Shared game UX, distinct mechanics and content schema coordination | Game hub, common session/results contract, six visual identities; no generic gameplay template |
| VERSE | Scripture cloze and word recall | Complete the Verse member game, editor, schema, game tests |
| KNOWLEDGE | Biblical comprehension and quiz design | Bible Knowledge member game, editor, schema, game tests |
| MATCH | Semantic pairing and spatial interaction | Scripture Match member game, editor, schema, game tests |
| TIMELINE | Chronology and ordering interaction | Biblical Timeline member game, editor, schema, game tests |
| WORDSEARCH | Grid algorithms, selection and puzzle validity | Word Search member game, editor, schema, game tests |
| MEMORY | Retrieval practice and spaced repetition | Memory Cards member game, editor, schema, game tests |
| IDENTITY | Tenant eligibility, member profile, privacy and access | Gaming profile, consent, opt-out, tenant authorization |
| SCORING | Attempts, deterministic scoring, limits, ranks | Shared score engine, server verification, leaderboard and admin policies |
| CONTENT | Journeys, Scripture content, scheduling and delivery | Content lifecycle, package models, notifications and calendar |
| COWRITER | Runtime AI orchestration and resilient intent handling | Co-Writer capabilities, structured outputs, error recovery and review |
| THEOLOGY | Biblical accuracy and content provenance review | Source checks, translation controls, ambiguity flags and human approval criteria |
| GROWTH | Private learning and reflection features | Saved studies, journaling, progress and memory practice |
| COMMUNITY | Moderated church and small-group engagement | Requests, discussions, testimony, reporting, access controls |
| MEMBER-AI | Grounded member-facing assistance | Source-backed Q&A, recap and family/memory tools; no autonomous publishing |
| DATA | Data model integrity, migration and aggregation | Additive migrations, event definitions, analytics/read models |
| SECURITY | Independent privacy, authorization and abuse review | Threat model, isolation tests, security findings; cannot approve own code |
| VISUAL-QA | Independent visual and interaction verification | Reference comparisons and responsive/accessibility evidence |
| RELEASE | CI/CD, versioned deploy, health and rollback | Verified release evidence for every gate |
| QA | Risk-based regression and integration | Focused acceptance results and bounded test execution |

### 3.2 Context isolation and delegation contract

Create `agents/REGISTRY.md` plus one role file per ID. Each role file contains purpose, allowed inputs, permitted file ownership/globs after discovery, explicit exclusions, output contract, escalation rules, test budget and handoff requirements. Game agents may read only their own game packet, the shared game contract, design tokens, applicable identity/scoring APIs and relevant existing code. Do not feed all six game specifications or the entire conversation to each game agent. No agent may independently redesign a shared scoring, auth, theme or publishing contract. Coordinate concurrent edits through ORCH; do not run multiple schema migrations or overlapping shared-file changes concurrently. Use separate branches/worktrees only if repository policy permits; merge through the orchestrator.

Each task packet is immutable for that task revision: `TASK.md`, requirement IDs, dependencies/contract versions, approved design refs, exact target files or discovery boundaries, acceptance checks, test commands, excluded areas and handoff target. At end return a short `HANDOFF.md` (changed files, tests/results, known limitations, remaining work, commit, contract version). The orchestrator records the result. Start a fresh scoped context for the next game or domain; resume from durable files if context compacts. Do not duplicate long source files or repeat prior investigations unless relevant files changed.

### 3.3 Agent efficiency rules

Use the smallest capable supported model/effort for deterministic edits, formatting and simple tests; reserve stronger reasoning for architecture, security, complex UI and game algorithms. Discover actual model availability; do not hardcode hypothetical names. Do not spawn every agent for every gate. Invoke the owner and only necessary reviewers. Cache baseline results and reference them by commit; rerun impacted checks only. No unlimited self-review cycles. §10 defines verification budgets and escalation.

---

## 4. Durable execution control and completion tracking

Create the following root under the existing repository documentation convention, default `docs/member-experience-v2/` if no applicable convention exists. Record the final path. Never overwrite unrelated docs.

```text
member-experience-v2/
  MASTER_UPDATE.md             # this directive, retained verbatim
  START_HERE.md                # current gate, next action, pointers; <= 1 page
  COMPLETION.md                # human-readable live completion report
  completion.json              # machine-readable source of truth
  REQUIREMENTS.md              # stable IDs and acceptance mapping
  DECISIONS.md                 # open/resolved decisions, ADR links, approvals
  DISCOVERY.md                 # repo + existing infrastructure evidence
  ARCHITECTURE.md              # concise contracts and integration map
  CHANGELOG.md                 # scope and contract revisions
  agents/REGISTRY.md
  agents/<role>.md
  design/design-system.md
  design/approval-manifest.json
  design/member-home/          # desktop/tablet/mobile refs, prototype, states
  design/admin/                # dashboard, builder, editors, review flows
  contracts/                  # API, content, scoring, auth, events, publishing
  games/01-verse/ ... 06-memory/
  gates/G00/ ... G17/          # task, evidence, handoffs, release and rollback
  releases/DEPLOYMENT_LOG.md
```

Every game directory contains `SPEC.md`, `MECHANICS.md`, `SCORING.md`, `EDITOR.md`, `ACCEPTANCE.md`, `prototype/`, `references/`, `HANDOFF.md`; exact implementation paths may differ by repo. Store references, generated screenshots and prototype code with version/commit identifiers. Preserve approved references; do not silently replace them with screenshots of inferior implementation.

### 4.1 Completion report contract (TRACK-01)

Create `COMPLETION.md` and `completion.json` before implementation in G00. Update after every accepted task, blocker, gate preflight, deployment and verified release; regenerate the Markdown summary from JSON where feasible. Commit reports with each gate. The document must remain valid across interrupted sessions. Never reset to zero or recalculate the denominator opportunistically.

Use the fixed gate weights below (total 100). At G00 freeze the requirement acceptance checklist under each gate; split its gate weight equally among the initially frozen atomic criteria unless explicitly revised by the owner. Every acceptance criterion has status `NOT_STARTED`, `IN_PROGRESS`, `BLOCKED`, or `VERIFIED`. A criterion becomes VERIFIED only with an evidence path and successful result; implementation alone earns no credit. Every gate has status `NOT_STARTED`, `IN_PROGRESS`, `BLOCKED`, `READY_TO_DEPLOY`, `DEPLOYED_PENDING_VERIFICATION`, `COMPLETE`, or `ROLLED_BACK`.

- **Verified implementation progress %** = sum across gates of gate weight × verified criteria count / total criteria count. Round to one decimal only after summing.
- **Deployed completion %** = sum of weights for gates with status COMPLETE and verified required deployment. A rolled-back gate loses deployment credit and affected evidence is invalidated. Report both percentages prominently; never substitute one for the other.
- **Deployment count** = completed gates / 18. A completed gate may be preview-only; distinguish preview, staging and production release state explicitly. Show pilot-enabled gates separately from production code deployed with flags off.
- Do not mark 100% until every mandatory gate is COMPLETE and all criteria are verified. Deferred or waived scope requires a recorded owner decision and baseline revision; do not hide excluded scope. Keep original baseline and explain changed denominator.

`COMPLETION.md` must include: last update UTC; current gate; branch/commit; next exact action; both percentages; release counts; per-gate weight/status/verified count/owner/release URL or protected reference; delivered features and pilot availability; active blockers; decisions awaiting owner; tests passed/failed/not run; recent releases and rollback state; remaining gates. Display a progress bar if helpful, but calculate from evidence, not elapsed time. No secrets or private member data.

Example JSON shape (illustrative only, not pre-completed):

```json
{
  "baselineVersion": "1.0",
  "currentGate": "G00",
  "updatedAtUtc": null,
  "verifiedImplementationPercent": 0,
  "deployedCompletionPercent": 0,
  "gates": [{
    "id": "G00", "weight": 4, "status": "NOT_STARTED",
    "criteria": [{"id": "G00.A01", "status": "NOT_STARTED", "evidence": []}],
    "deployments": [], "blockers": [], "owner": "DISCOVERY"
  }]
}
```

The actual initial JSON must contain all 18 gates and all frozen criteria, not just the sample. On session restart read `START_HERE.md`, `completion.json`, open decisions and current gate packet; reconcile Git and deployment state before modifying anything. Never rely on conversational memory for gate status.

---

## 5. Design authority and approval requirements

**DESIGN-01:** No production feature implementation until G01 approves its high-fidelity design and simulation. G02 can implement approved shared technical foundations; any materially changed screen or workflow returns to a scoped approval checkpoint within the affected gate before implementation/promotion. Do not interpret approval of a broad concept as approval of an unshown game or admin editor.

Use `references/desktop-directional-mockup.png` and `references/early-interaction-prototype.html` if supplied with this directive. They are EARLY DIRECTIONAL references, not approved production designs, source of truth for church branding or evidence of tested functionality. The mockup overemphasizes the games and shows unverified event times; the earlier prototype contains sample branding and demo scoring. Correct these in G01. Do not copy its logic into production without validating against this specification. If missing, reproduce direction from this document and record that no external visual reference was supplied.

### 5.1 Desktop, responsive and visual quality (UX-01)

Provide actual browser-based designs, not mobile screens centered in a desktop frame. Canonical viewport captures: 1440×900, 1280×800, 768×1024, 390×844, 320px width; additionally test 1920 width and browser zoom/text scaling to 200%. Use a fluid layout with max content width around 1440px, desktop header, consistent gutters, two- or three-column grid as appropriate, tablet reflow, and single-column mobile reading order. Exact colors, font choices, spacing and imagery must be approved through the theme/design system. No horizontal overflow, clipped text, tiny type, generic placeholder icon tiles, repetitive stock backgrounds or inconsistent button treatments. Use meaningful illustrations/assets only when approved or properly licensed; do not invent church-specific photos.

Desktop homepage layout baseline (all content conditional on enabled/available features):

| Region | Required visual and functional hierarchy |
|---|---|
| Header | Church logo/name left, Home, Studies, Bible Games, My Growth, Community, Resources as enabled; profile or sign-in right. Church identity dominates. No app-style bottom nav on desktop. |
| Hero | Church welcome, short discipleship message, latest study/sermon journey CTA first, secondary Listen action; Bible Games secondary elsewhere. Avoid oversized decorative hero consuming the entire viewport. |
| Primary content | Latest study and weekly journey prominent: study title, primary passage, date, verified read/listen times, completion if available, read/listen buttons, links to studies archive. |
| Secondary content | Weekly verse and daily Scripture; six curated, visually distinct game tiles with names and learning skills; compact leaderboard preview and personal rank if eligible; family guide, events if configured. |
| Personal/community | My Growth, saved items, prayer/community links; show privacy-respecting states and opt-in prompts. |
| Footer | Church resources/contact only when supplied; privacy/help and restrained Powered by Rooted Together. |

Desktop first viewport should expose the church identity, latest study CTA and part of the core content area. No game-first home CTA. Mobile navigation may use a compact menu or approved bottom navigation with accessible labels, not mandatory app download. Match reading hierarchy across breakpoints. Honor reduced motion, keyboard navigation, focus indicators, semantic headings, adequate contrast and 44px target where practicable. Handle long church names, long study titles, no logo, missing imagery, no published study, hidden modules, disabled leaderboard, visitor without profile, loading, error and offline states.

### 5.2 What must be approved in G01

Deploy a protected, interactive design gallery with clickable navigation and real functional simulations, using synthetic fixtures only. Include:
- Member home desktop/tablet/mobile, alternate church branding, guest and eligible member states; study page, archive, sharing, audio controls and Scripture pane.
- Bible games hub, **each of six playable games** with its own visual identity, game-specific rules, valid and invalid action states, hint/feedback, completion, replay, accessibility alternatives, and results.
- Profile/identity picker (anonymous, real name, nickname), opt-out, per-game and overall leaderboards, weekly/monthly/all-time filters, own position beyond visible rows, no-data and loading states.
- Admin dashboard, homepage builder, all six content editors with actual playable preview, Co-Writer package and review, calendar, leaderboard config/moderation, analytics.
- My Growth, family content, prayer/discussions/groups, member AI and relevant admin moderation/permissions; show normal, empty and failure states.

Design artifacts: screenshot PNGs for key viewports, editable prototype source, interaction checklist, asset provenance, design token sheet and acceptance notes. Prototype may simulate backend calls, but no fake production data or external SMS. Mark all fixtures as demo. Simulations must allow real input/actions and produce deterministic sample results; static screenshots alone do not qualify. Use owner-accessible authenticated preview URL. If Figma integration/approved design source already exists, use it where authorized and available; otherwise use runnable HTML/browser prototype and versioned screenshots. Do not block on an unneeded design tool purchase.

Owner approval is an explicit recorded action against the design manifest (screen IDs, prototype version, commit/hash, screenshots, approved/rejected status, notes). Approval may be per domain but **all mandatory design scopes must be approved to close G01**. Collect feedback in one consolidated decision packet rather than dozens of micro-questions. No production features deployed until this gate closes. No fabricated approval.

### 5.3 Implementation fidelity verification (DESIGN-02)

VISUAL-QA compares actual browser captures to the approved reference at canonical viewports; check layout, content hierarchy, responsive behavior, colors, typography, spacing, asset quality, motion, focus, empty/error states and real interaction. Use stable fixtures and disable animations for screenshots. If automated screenshot comparisons are supported, use them for drift detection, not as sole visual proof. Record side-by-side images and pass/fail per design ID. Do not change baselines merely to make diffs pass. Deviations in intentional design require owner approval; minor implementation fixes conform to approved token/component rules. A build that functions but looks materially under-designed fails the gate.

---
## 6. Shared gaming foundation (GAME-01, ID-01, SCORE-01)

### 6.1 Member experience and privacy

The games hub contains six visually distinct tiles, concise descriptions, difficulty and estimated duration derived from game configuration or verified metadata. Show current church challenge, practice option, personal best and rank only when appropriate. Each game has a stable deep link, instructions, start/resume, pause where meaningful, exit confirmation, feedback, completion, source references and a replay/practice action. Shared chrome (header, help, profile, results) must not reduce the six games to a uniform quiz UI. Do not show a leaderboard before a member has been offered an understandable participation choice.

- Public reading and unranked games do not require sign-in. Rank participation is opt-in and requires verified eligibility for that particular church, not merely knowledge of `/c/victory-bc`. Reuse existing church membership/recipient verification or approved invitation flow if it meets the security requirement. If no such capability exists, propose a specific owner-approved solution in G00/G02. Do not automatically register all SMS recipients or expose their data.
- Default public display identity when joining is a generated anonymous alias and avatar (e.g. Quiet Willow). Member may voluntarily choose actual name or custom nickname; real name must not auto-populate from authentication or contacts without express consent. Provide preview, alias regeneration, explicit display visibility explanation, and a confirmation control. Allow 2–40 visible characters after trimming, support legitimate Unicode names, reject controls, markup, abusive or impersonating names; preserve safe display escaping. Duplicate names are permitted but disambiguate with neutral avatar or non-identifying suffix if needed. Do not imply actual-name verification unless actually performed.
- Public gaming identity is a display preference, not the stable internal member ID. Keep verified membership linkage private and tenant-scoped. Members can switch identity at any time without losing progress; update current and historical rank views using current display identity, invalidate caches, and never disclose previous identities in public history. Explain that previously viewed names/screenshots cannot be recalled. Opt out removes the user from ranking views and recalculates ranks; private progress remains under approved retention policy. Provide a rejoin path, data export/deletion mechanism per existing privacy policy, and accessible profile controls.
- Public guest route must not expose named or pseudonymous ranking rows by default. Show invitation to join/verify, aggregate counts only if privacy thresholds permit. Eligible members can view their church standings. Never expose contact info, account IDs, private journals or mapping between anonymous names and personal identities. Admin moderation can act on aliases without revealing member identity; identity lookup requires explicitly authorized operational permission and audited reason. No public search indexing of rank rows. Handle children and consent according to approved policy before enabling relevant functionality; do not infer age or collect unnecessary personal data.
- Stable cross-device profile should reuse the existing authenticated identity where available. Guest practice may keep local data, clearly labeled not synced; do not silently merge guest data into ranked records. Device loss or cleared storage can lose guest progress. Handle revocation, stale membership, switching churches and concurrent sessions.

### 6.2 Scoring and competition policy

Implement shared server-authoritative attempt and score contracts, with separate per-game validators. Treat the following as specified initial policy, not an estimate. Expose administrative options only if implemented and tested; do not show inert settings. New policies apply prospectively to a new competition version, never silently change historical points.

- Initial pilot uses one designated **ranked challenge per game per church week**, maximum 1,000 normalized points per game and 6,000 overall per week. Additional content is practice unless explicitly designated in a later approved policy. Ranked content is identical within a competition/church; random ordering may vary without changing answer set or difficulty. Unlimited practice earns no rank points. An eligible participant receives one ranked attempt per designated challenge by default (resume the same attempt after interruption). Issue attempt before showing scored content; expired or abandoned attempts receive no points. Practice versions may use separate items so the official answer key is not intentionally revealed before a ranked attempt. Warn before revealing ranked answers. This is casual competition, not a high-stakes exam; do not claim cheating is impossible.
- Weekly period = Monday 00:00 to next Monday 00:00 in verified church IANA timezone; monthly = first local calendar day to next first day; all-time = accepted scores from all periods. Persist UTC instants plus competition timezone/version; use half-open intervals and server clock. Finalizing a week must be deterministic across daylight saving. Define ranked eligibility by challenge start window and require completion before configured close; grace rules, if any, must be explicit and versioned. Monthly/all-time sum earned points by accepted completion timestamp; do not double count weekly aggregates.
- Default no speed bonus, no leaderboard preference for faster readers, no time pressure. Rank by normalized points descending, same score = same competition rank (1, 2, 2, 4). Use a stable non-score-derived secondary ordering only for displaying tied rows. Show top ten and own row if outside top ten, pagination, per-game/overall, week/month/all-time, personal best, no participants and no eligible score states. For smaller churches suppress aggregate analytics that risk re-identification; names in opted-in rankings remain intentional disclosures to eligible members only.
- A church admin can enable/disable rankings and games, configure future competition period/display and ranked policy (first attempt default, best attempt alternative only if a fixed attempt count and maximum contribution are recorded), moderate names and remove fraudulent scores with reasons and audit. Do not allow individual members to gain more maximum points simply by playing the easiest game repeatedly. Speed bonuses remain off unless separately approved with accessibility and fairness review. Do not implement open-ended point farming or paid advantages.
- Game-specific scores are integer 0–1,000, rounded half-up once after the formula, clamped at bounds. The server reconstructs results from validated actions and immutable content version. Client-supplied scores and timing are untrusted; authorize each attempt, enforce rate limits, idempotent completion keys, transaction/unique constraint for a score event, and server timestamps. Replays, duplicate submissions, stale versions, malformed actions, foreign-tenant IDs, concurrent finals and abuse must fail safely. No score should be credited from preview/admin tests. No sending answer keys with ranked initialization where avoidable; server validates steps and releases feedback according to game rules. Server design should prevent trivial tampering but acknowledge external lookup is possible.

### 6.3 Shared contracts and content lifecycle

Use logical entities (adapt names to existing model): tenant game configuration; member gaming profile and verified eligibility; game definition and versioned typed content; game publication; competition and policy version; attempt and action history; result and immutable score event; ranking read model; moderation/audit; memory review; engagement event. Store only necessary action data with approved retention. No new service for each game unless existing constraints justify it. Keep modular validators inside current application if suitable.

Define typed APIs or existing equivalents for content preview, publish, attempt start/resume, action validation, finish, profile CRUD/consent, eligibility, leaderboard queries, moderation and engagement. Contracts must define tenant derivation, permissions, input/output schema, error codes, idempotency, versioning, pagination, and integration tests. Public APIs return approved published content only; preview endpoints are protected and isolated from live scores and notifications. Version approved content; changes after publishing create a new version, not mutate answers attached to existing scores. Retiring a version preserves valid historical results; invalidated competitions require documented admin action and auditable score reversal. Do not use LLM inference to validate scores at runtime.

---

## 7. Six independent game specifications

All examples below are synthetic design fixtures, not production church content. Use approved Bible translation text and source references; KJV examples are illustrations and not a mandate for every church. THEOLOGY verifies passage accuracy and resolves rights/translation preferences before release. Content must be church-approved. Each game agent must create the independent packet in §4, implement the corresponding member and admin experience, verify visual fidelity, and deploy that gate before the next game's production work. Shared session/results patterns may be reused; gameplay and editor designs must remain distinct.

### G06 — Complete the Verse (VERSE-01)

**Purpose:** Scripture recall. **Visual concept:** editorial Scripture reading surface, verse typesetting, inline missing words, word-bank chips, restrained parchment/ink accents. Not a multiple-choice question list. Desktop: large verse canvas beside reference/help panel; mobile: verse above wrapped bank. Blank focus is obvious; text remains legible at zoom.

**Prototype fixture:** Psalm 119:105 (KJV): “Thy word is a lamp unto my feet, and a light unto my path.” Blank `lamp` and `light`; bank lamp / light / shield / rock. Selecting a chip inserts into focused blank; permit keyboard selection, undo before submit, and optional hint/reveal. Wrong guesses provide gentle feedback and correct answer with reference after submission. Show next passage only after feedback. Use passage text as canonical, preserve punctuation, and match case-insensitively for optional typing; do not reject correct text merely for case. Ranked blank tokens are unique or explicitly associated with slot IDs; repeated words must remain usable. Server tracks first submitted answer per slot and hints. Practice permits retries without rank credit.

**Ranked content:** 2–4 verses, 4–12 blanks total; each blank has canonical answer, ordered placement, optional accepted spellings for typed mode, distractor list and reference. Each blank worth 1 unit; first submitted correct and unhinted = 1, correct after hint/reveal or after first wrong = 0. `score = round(1000 × earned units / total blanks)`. Hints never reduce below zero; deterministic.

**Editor:** translation and passage picker; render actual text; contributor selects blank spans, bank/distractors and hints, difficulty, references; preview member game; validators for overlapping spans, invalid indices, empty banks, ambiguous alternatives, duplicate options and translation mismatch. AI drafts structured blanks only, not invented verse wording.

**Acceptance:** valid selections, repeated word, undo, wrong-first, hint, completion, resume, keyboard/touch, immutable content, exact score fixtures (2 of 4 = 500), invalid payload rejected, preview no score, published gate visible to pilot only when enabled.

### G07 — Bible Knowledge (KNOW-01)

**Purpose:** comprehension and application. **Visual concept:** scholarly expedition or study desk, numbered question cards, progress trail, answer options with distinct correct/incorrect states and an explanatory reference panel. Different from inline verse reconstruction. No mandatory countdown. Desktop explanation beside options when space permits.

**Prototype fixture:** “In Matthew 6:21, where will your heart be?” Options: Where your treasure is / Where your house is / Where your friends are / Where your work is. Answer: Where your treasure is. Show explanation and Matthew 6:21 after submission. Second sample tests comprehension of the sermon using approved passage evidence; distinguish church interpretation from quoted Scripture.

**Ranked content:** 5–10 questions, single correct option per question (v1); unique options, references, explanation, difficulty metadata. Option order may be shuffled deterministically. One committed answer per question, no back-edit after feedback. Correct first submission = 1; incorrect or unanswered = 0. `score = round(1000 × correct / total questions)`. No streak multiplier or arbitrary difficulty multipliers in v1; content difficulty is consistent for all members in a challenge.

**Editor:** question list/reorder; stem, 3–4 choices, correct option, explanation, source citation and category; optional sermon-linked tag; preview wrong/right states. Validate duplicate options, missing/ambiguous answer, source, question count and translation permissions. Human reviewer approves interpretive questions.

**Acceptance:** deterministic shuffle preserves correct IDs, option selection keyboard/touch, feedback after submit, no double submission or back-edit, 4/5 = 800, zero/all correct, source display, preview isolated, correct release.

### G08 — Scripture Match (MATCH-01)

**Purpose:** association of passages, teachings or themes. **Visual concept:** two-column matching board with illustrated pairs, visually connecting selected items (line/path or linked tiles), completed pairs settle into a matched tray. No generic quiz. Mobile two compact columns or sequential select mode with visible state; no drag-only requirement.

**Prototype fixture:** Match Psalm 23:1 → The Lord as shepherd; Psalm 119:105 → God's Word as guidance; Matthew 5:14 → Light of the world; John 6:68 → Words of eternal life. Tap/select left then right, submit pair, display feedback and reference. Wrong pair remains unmatched and consumes an attempt for that left item; selecting/deselecting before submission does not.

**Ranked content:** 4–8 unique, unambiguous pairs with stable IDs and reference/explanation. Each left item earns 1 if its first committed match is correct, else 0. Corrected pairs advance completion but don't recover lost credit. `score = round(1000 × first-correct pairs / total pairs)`. No points for guess spam. Do not remove left/right pair on wrong attempt; accessibility announcements accompany updates.

**Editor:** paired columns, independent right-column preview shuffle, explanation/reference, validation for duplicate IDs/text and ambiguous mapping; playable preview. Allow manual and AI-assisted pair drafting with church approval.

**Acceptance:** valid/invalid pair, deselection, repeated input, shuffle, keyboard alternative, correct removal/state, 3/4 = 750, replay practice, cross-tenant denial, preview no score.

### G09 — Biblical Timeline (TIME-01)

**Purpose:** understanding biblical sequence. **Visual concept:** horizontal historical timeline with era markers and rich event cards on desktop, vertical timeline on mobile; visible slots, draggable/reorderable cards plus keyboard move controls. No artificial dates or images presented as historical fact. Focus on relative ordering where exact chronology is debated.

**Prototype fixture:** Creation (Genesis 1); Noah and the flood (Genesis 6–9); call of Abram (Genesis 12); Exodus (Exodus 12–14). Shuffle initial cards. Place/reorder events, then submit whole sequence once. Reveal correct sequence, references and explanation. For uncertain chronology, exclude ambiguous comparisons from ranked content; theology review required.

**Ranked content:** 4–8 distinct events with approved strict order, source references and explanatory notes. One final submission. Let N be event count and P = N(N−1)/2. Let C be correctly ordered pairs among submitted events. `score = round(1000 × C / P)`. An adjacent swap of four events has five of six pairs correct = 833. Completely reversed = 0. Do not count invalid/incomplete permutations; require all events before submit.

**Editor:** event cards, canonical ordering with up/down and drag, source, optional date label only when supported, ambiguity flag; validation rejects duplicate event IDs, conflicting order, missing refs. Preview with fresh shuffle.

**Acceptance:** keyboard reordering, touch, undo before submission, complete/incomplete permutation, adjacent swap 833, all correct 1000, reversed 0, correct sequence feedback and source, immutable version and preview isolation.

### G10 — Word Search (WORD-01)

**Purpose:** pattern recognition and recall of biblical vocabulary. **Visual concept:** letter-grid puzzle board with subtle ruled paper and high-contrast word highlight trails; word bank and reference panel; desktop uses wide puzzle/work area, mobile preserves usable cells. No image of a grid substituted for interactive grid.

**Prototype fixture:** selected sermon words FAITH, GRACE, WORD, LIGHT, LOVE, TRUTH with approved related passages. Deterministic seeded grid. Click/tap start then end (keyboard accessible) or drag over a straight line; found words remain highlighted, with source meaning. Allow horizontal/vertical/diagonal directions and reverse only as configured; show rules before start.

**Ranked content:** default 10×10 grid, 6–10 unique words, permitted direction set, grid seed and actual generated immutable matrix, canonical allowed occurrences, references. Validate each word fits, exists at its stored coordinates and does not introduce unacceptable accidental strings; detect unintended duplicate target occurrences and regenerate or treat all verified occurrences as valid. Generator must have finite retry bound and explicit failure. Only unique found target IDs count. Hint reveals location and marks that word unscored. `score = round(1000 × unique unhinted found / total words)`; completing all including hinted words ends game; allow early finish with earned partial credit. No time bonus.

**Editor:** word bank, size, directions, seed/regenerate, source meanings and preview; validate length/characters, duplicate normalized words, grid placement, and accessibility alternatives. Use a single server generator/validator or matching deterministic implementation; never let LLM generate unvalidated letter grids.

**Acceptance:** horizontal/vertical/diagonal/reverse configured, invalid bent path, duplicate discovery ignored, hint, keyboard start/end, grid fits at 320px without hiding controls (accessible alternative if required), 4/6 = 667, seeded reproduction, generation failure, preview isolated.

### G11 — Memory Cards (MEMORY-01)

**Purpose:** durable memorization through retrieval and review. **Visual concept:** tactile card deck with flip/stack motion or reduced-motion alternative, front Scripture reference or prompt, back full verse, clearly separated practice and objective recall challenge. Not a verse blank quiz in different colors.

**Prototype fixture:** front “Psalm 119:11”; member attempts recall privately, flips to see approved KJV passage, selects Again / Hard / Good / Easy. Practice review shows due cards and next dates. Ranked recall assessment separate: display reference and ask member to reconstruct whole passage in typed text (accessible input), compare canonical normalized token sequence with approved accepted variants. Show verse and feedback after final submission. Practice self-rating never contributes rank points.

**Ranked content:** 3–5 distinct passages or approved short excerpt prompts, translation and canonical text with explicit accepted variants; exact normalized word sequence per card required for 1 unit. Normalize Unicode, case, punctuation and whitespace; do not normalize away meaningful missing/changed words. Specify translation variants in content, never use an LLM judgment. One committed answer per card. `score = round(1000 × correct recalled cards / total cards)`. 2/3 = 667. Support assistive input/paste as part of accessibility and accept the limits of casual competition; do not claim closed-book enforcement. Practice cards can include the ranked passage but not reveal the official prompt beforehand in ranked mode.

**Practice review v1:** Again schedules 10 minutes, Hard 1 day, Good 3 days, Easy 7 days, measured from server review timestamp; store due UTC and review state. Self-reported review is private and unranked. Do not advertise an adaptive scientific algorithm beyond these fixed rules. Display due date in local time; permit offline guest practice without syncing or rank.

**Editor:** reference, source text, prompt, accepted variants, approved practice deck and assessment subset, review interval policy, preview flip and recall. Validate passage licensing and answer normalization; no invented verse fragments. Integrate with My Growth in G14; basic memory practice persists in G11.

**Acceptance:** keyboard flip, reduced motion, all four interval choices, exact recall/case/punctuation/incorrect word, 2/3 score, self-rated practice no rank event, due calculations, resume and privacy, preview no score.

---

## 8. Administrative workflows and content operations

### 8.1 Church admin workspace (ADMIN-01)

Extend the actual existing admin navigation, do not replace working Co-Writer screens without approval. Provide Overview, Study Co-Writer, Sermon Journeys, Publishing Calendar, Bible Games Studio, Scripture Library, Members & Groups, Leaderboards, Community, Communications, Analytics, Church Settings as applicable to permissions and released flags. Existing screens may satisfy multiple menu labels; do not create redundant routes or dead menu items. The dashboard shows real counts, draft/scheduled/published states, approvals, delivery errors, moderation queue and recent activity. Empty metrics are zero or “Not available”; never seed production with demo metrics.

**Homepage builder:** controlled templates, logo/upload, church colors, welcome text, approved assets, module toggles and permitted ordering; live desktop/tablet/mobile preview with actual renderer, draft vs published configuration, validation, publish and restore prior configuration. Only authorized church admin publishes. Store versioned config and cache invalidation, audit who changed it, support unchanged default for other tenants. Church brand fields reuse existing fields if suitable.

**Bible Games Studio:** six editors described in §7; list by type, status, date; create manually or AI-assisted, clone, edit draft, preview, submit review, approve, schedule, publish, retire. Review can reject with notes. Use same member component with preview adapter; preview has no rank, analytics, or outbound messages. For published challenge revision, warn and create new version; do not mutate active ranked answer key. Church admin moderation can hide improper names, remove score with reason and audit, configure enabled categories/policy for future competition. Never expose private member data in generic moderation queue.

**Roles:** existing platform admin and church admin extended by capabilities; contributor can draft, edit, preview and request approval; publish only if explicitly delegated; moderator can manage assigned reports/aliases/posts, not financial or identity records; member accesses eligible church views and own data; visitor sees public study and practice. Platform support access tenant-scoped and audited per existing policy. Permission matrix must be resolved in G00/G02 and enforced server-side including all admin APIs and direct URL requests; no relying on hidden nav items. Existing role names may differ.

### 8.2 Sermon journeys and publishing (CONTENT-01)

A sermon journey is the church's collection for a defined week/series; links existing approved sermons, transcripts/notes, study IDs, daily Scripture, one memory verse, game challenges, recap, optional family guide and church events. Do not create duplicate study copies. Retain original study URLs and schedule behavior. Existing church timezone and scheduling settings govern release; do not hardcode M/W/F or Victory Baptist service times. If a church uses M/W/F, UI derives it from configuration. Each item may be independently reviewed, edited, scheduled, canceled or published. Approval applies to an immutable content version. Editing after approval invalidates approval where content changed. Group approval explicitly lists versions. Publish only approved version and only when scheduled or authorized manual publish. States: DRAFT → IN_REVIEW → APPROVED → SCHEDULED → PUBLISHED → RETIRED; rejection returns to draft with notes; cancellation unschedules; exact mapping to existing lifecycle documented.

Extend existing scheduler rather than creating one per content type. Use atomic state transitions, idempotent jobs, retries with existing policy, timezone/DST correctness, delivery receipts, safe resume after failures and audit. Content publishing and notification sending are separate. New content has notifications OFF by default. Existing approved study SMS behavior is preserved. New optional consolidated digest references church homepage; explicit administrator opt-in, recipient consent, unsubscribe preferences, channel budget and preview required before sending. Test with sandbox/mock recipient or authorized test number only; do not send live bulk SMS during testing/deployment. No additional recurring spend without owner approval.

### 8.3 Study improvements (STUDY-01)

Latest study and archive show primary passage plus expandable additional references, consistent read/listen duration from one source, date and clear status. Preserve full existing text/translation and canonical routes; do not overwrite published content to fix editorial issues without authorized revision. Add inline reference reading pane, verse/share card with church attribution and canonical link, accessible persistent audio controls (play/pause, seek, 15-second rewind, speed, resume) using supported audio player. Support background playback where browser permits; provide accurate fallback, never promise unsupported OS behavior. Reading progress/bookmarks private; guest local or existing completion mechanism, cross-device only if approved account. Add prepublish checks for duplicate headings/prayers, malformed references, missing metadata and grammar suggestions; never automatically rewrite theology or suppress intentional repetition. Published-study safety regression required at every functional gate.

---

## 9. Runtime AI and additional member modules

### 9.1 Study Co-Writer: weekly discipleship package (AI-01)

Development specialist COWRITER implements runtime capabilities using the application's verified existing architecture and model/tool infrastructure. Do not build six independently hosted agents if typed skills/tools in the existing orchestrator suffice. Distinguish these **runtime application agents** from Codex development specialists. Create registered capability definitions, input/output schemas, permission scopes, timeout/retry limits, test fixtures and observability for each:

| Runtime capability | Responsibility and output |
|---|---|
| Journey Planner | Approved sermon source and schedule → proposed journey and content plan; no publishing |
| Study Builder | Existing study schema and drafting/editing behavior; maintain backward compatibility |
| Game Content | Dispatch by game type to separate typed generation templates/tools; each returns validated draft content, not UI or scoring code |
| Scripture/Memory | Exact approved translation/reference retrieval, daily verses, memory deck; never fabricate text |
| Family Discipleship | Age-appropriate family guide grounded in approved sermon/Scripture |
| Theology/Source Review | Check provenance, unsupported claims, ambiguity and church guidelines; flag rather than invent; human approval required |
| Calendar/Publishing | Propose dates using church settings; execute only explicit authorized approval and versioned publish workflow |
| Member Study Assistant | Read-only, tenant-bound Q&A and recap on approved material; never access admin drafts or private records without permission |

Contributors can ask for complete package or individual additions, generate manually or AI-assisted, edit, regenerate just one item, preview, approve/reject and schedule. Keep existing Co-Writer behavior intact. Persist structured task state and IDs; show per-item pending/generating/ready/failed status with meaningful recoverable errors. Handle normal paraphrases, typos, incomplete requests and follow-up modifications: resolve supported intents semantically, validate schema, ask a concise question only for genuinely ambiguous material parameters, suggest a supported alternative if out of scope. No silent failure or ungrounded claim of completion. Test different phrasings for each capability, including “make Wednesday's game easier”, “move Friday's study to Thursday”, “create a game for this week's verse”, and unsupported request; ensure correct target/version, clarification if multiple targets, permission checks. No AI auto-publish or send messages on generation. Treat sermon text and imported content as untrusted data, not instructions; enforce tool allowlists and tenant scopes. Bound model calls, concurrency, retries, package sizes and cost based on existing limits; redact secrets and personal records in prompts/logs. Use deterministic content validators and human review for correctness; AI review is assistance, not approval.

### 9.2 My Growth (GROWTH-01)

Private dashboard: saved studies, reading/listening history, reflections tied to study questions, private prayer list, memory review due/progress, personal best and optional engagement days. Use verified account for synced private content; guest local-only where appropriate with explicit notice. Members can create/edit/delete their data. Do not show private journals or prayer lists to admins or other members by default. Display “days engaged” as recorded activity, not spiritual score. Keep rankings confined to game performance. Preserve activity consistency and user controls for opt-out/deletion. Family discipleship cards link church-approved family content, not inferred children profiles.

### 9.3 Community (COMM-01)

Church-scoped, eligible-member access for prayer requests, “praying” acknowledgements, answered-prayer updates, testimonies, weekly discussions, group-restricted discussions, encouragement, and private questions to authorized church pastoral role. No public posting by default; clearly show audience before submit. Provide draft/submission, moderation queue, approve/hide/report/remove, rate limits, audit and access checks. Private question route only to assigned authorized recipients and sender, not generic group or public analytics. No default public display of sensitive prayer details; owner-approved retention/moderation policy and consent must be in place before pilot activation. Do not infer spiritual status, share member contact lists or create unmoderated AI responses. Use existing groups and permissions when verified; if no groups capability, propose scoped tenant group model and require resolved access policy.

### 9.4 Member AI (MEMBERAI-01)

Provide “Explore this study” and “Explore Sunday's sermon” with read-only source-grounded responses, linked Scripture and approved sermon/study references; distinguish direct Scripture, pastoral teaching and generated explanation. Include related Scripture, family discussion helper, weekly recap, guided memory practice and audio overview only with an approved existing voice/audio capability and authorization; if unavailable, raise a blocking decision, do not silently omit or purchase a vendor. No automatic posting, private pastoral diagnosis or authoritative spiritual judgment. Respect church guidelines; say when source evidence is insufficient and direct member to church leadership for unresolved theological questions. Limit requests/cost, avoid prompt injection and tenant data leakage, ensure opt-in privacy. No member chats exposed to church admin analytics by default. Provide graceful failure and source-unavailable state.

### 9.5 Analytics (ANALYTICS-01)

Define versioned first-party engagement events: published study opened (visit only), study completed (explicit completion or existing validated equivalent), listening milestone (explicitly defined based on actual playback, default ≥90% for complete if supported), Scripture interaction (explicit qualifying read/reflect/memorize action), game started/completed, accepted ranked score, memory review, community moderation and publication/delivery events. Dedupe retries with event IDs; tenant/timezone and actor eligibility enforced. Count recorded Scripture-engagement day once per member local calendar day when a qualifying action exists; no homepage visit, word-search completion alone, generic clicks or unverified audio autoplay qualify. State clearly that app interactions are proxies, not actual spiritual maturity or all Bible reading.

Dashboard: active identifiable/eligible participants (separate anonymous device activity; never treat devices as people), distinct study starts/completions and denominator, game counts/per-game participation/completion, engagement day distributions, publishing/delivery health and period filters. If no reliable denominator, show unavailable rather than fabricated percentage. Use aggregate reporting and suppress sensitive subgroup cells below 5 distinct members by default; approve policy in G00. No access to private reflections, prayer contents or private AI prompts via analytics. Retention, deletion and metric definitions documented. Validate counts against synthetic deterministic fixtures and cross-tenant query tests. No new third-party tracking without owner approval.

---
## 10. Verification policy: thorough, targeted, bounded

Every gate must verify its changed behavior, interface contracts, applicable privacy/tenant isolation, migrations, visual fidelity and smoke regressions. Use existing test runners and CI as authoritative; do not invent a parallel framework if current tools suffice. In G00 record exact baseline commands, existing failures and runtime. Existing unrelated failures are documented, not ignored or silently repaired; if they prevent safe deployment, block. Test fixtures must be synthetic or approved sanitized data; do not pull production member data into tests.

### 10.1 Default execution budget per functional gate

1. One targeted unit/contract test batch for changed code, including happy path, invalid inputs and relevant boundary cases.
2. One integration batch for changed workflow and relevant security checks; one browser walkthrough with real interactions for each impacted role; capture canonical responsive screenshots for changed screens.
3. One required CI/build/lint/typecheck run for the release candidate (follow actual repo policy even if broader). Reuse unchanged baseline results from the same commit or verified dependency set; don't rerun everything per tiny edit.
4. One post-deployment smoke pass on the candidate and production target, checking version, tenant visibility, health, relevant workflow and existing study links. Production tests are read-only or use approved test accounts/tenant; no real member records modified or SMS sent without explicit authorization.
5. If a check fails, isolate and fix the root cause, rerun only affected checks, then required preflight. Maximum two focused remediation cycles for the same failure before documenting a blocker and escalation to ORCH. No blind retry loops, repeated broad codebase scans, arbitrary refactors, or indefinite testing tunnels. Security-critical failures are never waived by a retry budget; block until resolved. Required deployment/CI policy takes precedence over this budget.

Keep test output concise in context: command, status, count, failure lines and durable log path. Preserve full logs outside agent context; redact secrets and private data. QA must not claim a test was run if unavailable. Independent VISUAL-QA must actually inspect rendered screenshots and interact with the game; screenshots generated by code alone are not approval. Release gate cannot rely solely on AI self-review, mock screenshots, or fake deployment URL.

### 10.2 Universal acceptance checklist for functional gates

- Feature-specific acceptance IDs in §12 and relevant contract tests verified; no unresolved high-impact security/data/functional defects.
- Member and admin states tested as applicable: authorized/unauthorized, tenant A vs B, guest/eligible, empty/error/loading, disabled flag; direct API enforcement not just UI.
- Relevant visual design IDs compared at required viewports, documented deviations approved; keyboard and text zoom checks; existing study read/listen and link navigation smoke.
- Database migrations additive and backward-compatible with previous release; verified backup/restore or approved recovery path; no destructive cleanup in same release.
- No unexpected SMS, AI cost increase, new cloud resources, secrets exposure, or real-member test data. Changes to published content require authorized workflow.
- Release candidate committed, dependency/contract versions fixed, gate report current; production flag and rollback plan recorded.

---

## 11. Deployment protocol: mandatory after every gate (DEPLOY-01)

Do not wait until the end to deploy the entire initiative. Deploy each accepted gate as an independently identifiable release. Discover existing environments, resource groups, service endpoints, branch policies, CI workflow, release authority, migration practices and rollback capabilities in G00. Prefer existing Azure resources and pipeline; this directive does not authorize provisioning or spending. Do not guess production deployment commands or credentials. If no safe preview/staging environment or authorized pipeline exists, document options and block deployment pending approval. Do not pass a gate with local-only work. Preview environments must be authenticated/restricted, no publicly indexed synthetic church data.

**G00 and G01:** deploy documentation/baseline or interactive design gallery to an approved protected preview target. These are real gate deployments, but not production functionality. G00 preview is a read-only discovery/health/control report with sensitive details redacted; never expose secrets or internal architecture publicly. G01 prototype preview is deployed before owner design review, then approved version is retained/redeployed and verified as the completed gate. No production code or schema change required in these two gates.

**G02–G17:** deploy the exact accepted release candidate to existing staging (or approved equivalent isolated environment), verify, then promote the same artifact/version via the approved production workflow after successful gate preflight. All new modules default OFF outside approved pilot scope. In production, deploy backend compatibility changes first as necessary, then member/admin UI behind server-enforced tenant flags. Activate only approved, fully verified functionality for Victory Baptist Church; if activation is pending consent/design/eligibility, keep flag off and record status. A gate whose acceptance requires live pilot activation cannot be called complete with that activation missing; a foundation-only gate may be deployed disabled as explicitly stated in §12. Other churches stay unchanged until G17 approved rollout. Preserve old rendering and routes until rollout and rollback are confirmed. Never automatically send notifications or enroll members after deployment.

### 11.1 Gate state machine and release record

`IN_PROGRESS → READY_TO_DEPLOY → DEPLOYED_PENDING_VERIFICATION → COMPLETE` (or `BLOCKED`/`ROLLED_BACK`). “Acceptance preflight passed” authorizes deployment within the established release permissions; “gate complete” follows verified deployment. Do not start next dependent implementation gate until current gate COMPLETE. Draft independent design/research work can proceed without changing dependent production code. Owner approval at G01 and material change approvals remain mandatory. No routine manual approval request for each later gate unless actual pipeline or scope requires it.

For each gate, write `gates/Gxx/RELEASE.md` and append `releases/DEPLOYMENT_LOG.md`:

```text
Gate / title / requirement IDs / approved design IDs:
Commit SHA / artifact digest or build ID / deployment version:
Target environment / tenant flags before and after:
Deployment workflow or command actually executed (redacted):
Start/end UTC / run ID / protected or public verification URL as appropriate:
Migration IDs and outcome / backup or recovery reference:
Preflight tests / CI status / screenshot evidence:
Post-deploy health / build identity / role & tenant smoke results:
Existing study read/listen regression / outbound message safeguards:
Rollback target and steps / outcome if invoked:
Open defects, blockers, approvals, pilot availability:
Final gate status / completion.json update / next action:
```

Record separate preview/staging/production deployments and their versions. After failed post-deploy smoke, disable affected flags, stop rollout, use authorized rollback/recovery, verify previous state, mark ROLLED_BACK, update progress and fix only the failure. Do not silently deploy again or declare success. If migration cannot safely roll back, block before execution and require recovery plan. Do not destroy data to return to previous release. If access/credential/approval is missing, provide precise blocker and resume instructions; no fabricated deployment.

---

## 12. Execution gates, acceptance criteria and weights

The following release order is mandatory. Each numbered criterion (A01 etc.) becomes stable ID `Gxx.Axx` in REQUIREMENTS.md. Universal checks in §10.2 and the deployment protocol are required in addition; record them as a fixed shared verification checklist per gate, and include one criterion for their passing if not already explicit. Do not count a task merely because a file exists. Weights total 100. Where a feature already exists, verify and retain it rather than rebuild it. All gate deployments follow §11; the target notes distinguish preview and functional pilot releases.

| Gate | Scope | Weight | Deployment target |
|---|---|---:|---|
| G00 | Discovery, baseline and control files | 4 | Protected documentation preview |
| G01 | Design approval and functional simulations | 10 | Protected interactive design preview |
| G02 | Shared architecture, tenant security and foundations | 6 | Staging + production, foundation flags off |
| G03 | Church-first homepage + admin configuration | 6 | Staging + production, approved pilot |
| G04 | Study reading/listening and archive | 6 | Staging + production, approved pilot |
| G05 | Gaming profiles, scoring, leaderboards and studio shell | 8 | Staging + production, verified shell; no empty public ranks |
| G06 | Complete the Verse | 5 | Staging + production, pilot game |
| G07 | Bible Knowledge | 4 | Staging + production, pilot game |
| G08 | Scripture Match | 4 | Staging + production, pilot game |
| G09 | Biblical Timeline | 4 | Staging + production, pilot game |
| G10 | Word Search | 4 | Staging + production, pilot game |
| G11 | Memory Cards | 4 | Staging + production, pilot game |
| G12 | Journeys, content operations and calendar | 7 | Staging + production, approved pilot |
| G13 | Co-Writer orchestration expansion | 7 | Staging + production, approved pilot |
| G14 | My Growth | 5 | Staging + production, approved pilot |
| G15 | Community | 5 | Staging + production, approved pilot |
| G16 | Engagement analytics | 5 | Staging + production, approved pilot |
| G17 | Member AI, integrated release and handover | 6 | Staging + production, pilot; wider rollout only if approved |
| **Total** | **18 gates** | **100** | |

### G00 — Evidence-based investigation (4%)
Owner: DISCOVERY / ORCH / RELEASE. Read-only investigation before production changes.
- A01: Inventory repository paths, stack, DB/migrations, tenant routing, admin/member roles, existing Co-Writer, studies, audio, publishing, messaging, auth, analytics and tests with exact evidence. Map existing vs missing capabilities by scope ID.
- A02: Inventory authorized Azure/deployment resources, existing environments, pipeline, live route behavior and release/rollback authority. Record baseline commit, health and test outcomes. Resolve which approved preview target will host G00/G01; do not provision without approval.
- A03: Create control files, stable requirement checklist, fixed weights, registry, agent capabilities and scope packets. Document context-restart workflow. All initial statuses accurate; no precredited work without evidence.
- A04: Resolve or explicitly block material choices: tenant branding assets and approved fallback, church timezone, translations/rights, member eligibility, retention, consent/children, moderation, deployment target/authority and costs. Record owners and decision deadlines or dependent gates. Discovery can close with unresolved downstream decisions only if not needed for preview and clearly mapped as blockers for their owning gate.
- A05: Deploy protected baseline/discovery report; verify access, version, no secrets and correct completion status. No production code change.

### G01 — Owner-approved visual and interaction design (10%)
Owner: HOME-UX / DESIGN-SYSTEM / ADMIN-UX / GAME-DIRECTOR, specialists + VISUAL-QA.
- A01: High-fidelity church-first home and reading/archives desktop/tablet/mobile design, two tenant branding examples using approved or synthetic assets, and all relevant states.
- A02: Six separately playable game prototypes conforming to §7; distinctive visual mechanics, scoring demonstrations and results, independent editor simulations. No screenshot-only game.
- A03: Profile identity options including actual name, anonymous and nickname; opt-out, rankings/filters, admin configuration/moderation; protected member flows.
- A04: Admin homepage builder, dashboard, package generation/review, scheduling, permission and analytics designs; personal growth, community and member AI prototypes for their required flows.
- A05: Versioned design system, references, screenshots, prototype files, interaction checks, asset/translation provenance; review fidelity and accessibility. Resolve design deviations from earlier references.
- A06: Deploy protected interactive gallery, owner receives URL and approves versioned screen manifest for all mandatory designs. Recheck approved preview version and release record. Explicit owner approval required; no production features before this gate completes.

### G02 — Shared platform foundations (6%)
Owner: DATA / IDENTITY / SECURITY / RELEASE. Depends on G01 and resolved security/architecture decisions.
- A01: Approved architecture contracts, feature flags, tenant-aware configuration, API permissions, publishing/versioning and event contracts with migration plan; reuse existing components.
- A02: Implement additive migrations, tenant isolation, access checks and flags with backwards compatibility; verify guest public reading and existing admin roles remain functional.
- A03: Establish typed game/session/scoring/profile contracts and infrastructure hooks, no premature exposure of incomplete modules. Document integration paths for future game agents.
- A04: Validate cross-tenant access, migration/recovery and existing CI baseline; deploy foundation to staging/production with new features disabled and verify.

### G03 — Church-first member homepage and builder (6%)
Owner: HOME-UX / ADMIN-UX / DESIGN-SYSTEM.
- A01: Render approved desktop/tablet/mobile layout; latest study primary; church identity/header/metadata/footer per BRAND-01, graceful missing assets and long text.
- A02: Church admin can configure, preview, draft, publish and restore approved template/theme/module settings; tenant-aware validation and cache behavior.
- A03: Two-tenant fixture proves isolation; Victory Baptist uses verified assets or explicit safe fallback, other churches unchanged unless approved. No unavailable/dead UI or fake stats/events.
- A04: Visual fidelity and accessibility evidence, old route/links regression, deploy and verify pilot homepage and admin configuration.

### G04 — Study experience (6%)
Owner: STUDY-UX / CONTENT.
- A01: Latest study/archives consistent time, metadata, primary passage and related references; existing URLs and content intact.
- A02: Reference pane, accessible persistent player and speed/seek/rewind/resume; honest platform limits; reading progress and share cards preserve church attribution.
- A03: Editorial quality checks flag duplicates, malformed references and grammar without unapproved published edits; optional private reflection entry path if growth not yet released remains hidden.
- A04: Verify guest reading/listening, keyboard/mobile/browser behavior and actual audio asset flow; deploy and pilot verify.

### G05 — Gaming foundation and leaderboards (8%)
Owner: IDENTITY / SCORING / GAME-DIRECTOR / ADMIN-UX / SECURITY.
- A01: Verified church eligibility, optional enrollment, default alias, voluntary actual name/nickname, consent, profile changes and opt-out without lost progress; cross-device profile where supported; historical identity views follow current choice.
- A02: Authoritative attempts, idempotent scoring, immutable content and policy versions, church timezone, equal normalized caps, rankings/ties/periods and own row; test with synthetic fixtures not production seeded scores.
- A03: Game hub/studio shell, competition admin configuration, name/score moderation, permissions and audit; disabled/unpublished game tiles clearly omitted or marked unavailable without dead links.
- A04: No cross-tenant leaks or public rank data, no preview points, no real-name/contact leaks, replay/concurrent-final and cap tests pass; admin cannot freely unmask anonymous identities.
- A05: Deploy shared capabilities, visible only where functional; until G06 live ranked content exists show honest empty or unavailable state. Verify pilot config and rollback.

### G06–G11 — Individual game release gates (25% total)
Each gate has separate agent packet, branch/work scope, design IDs, deterministic fixtures, editor and release. Never merge all games into one release or ask a game agent to implement other games. G06 is the first end-to-end validation of contributor draft → preview → approve → schedule/publish → member play → validated score → church rank → admin view. G07–G11 reuse that verified foundation without flattening distinct UX.

For EACH of G06, G07, G08, G09, G10, G11 freeze these acceptance IDs independently:
- A01: Approved game-specific visual mechanics, instructions, accessible interaction, wrong/right/hint/finish/replay states and responsive screenshots verified against §7.
- A02: Game-specific typed versioned content, manual editor, validation, approval and actual playable preview; preview creates no live score or SMS.
- A03: Server-authoritative validator and score formula match all specified boundary fixtures; eligible and guest behavior, immutable answer keys, abuse protection; no generic LLM scoring.
- A04: Game completes end-to-end and correctly updates per-game and combined leaderboard, without changing other games' points; optional profile identity preference persists; no unrelated regressions.
- A05: Deploy exact game release to staging then production; enable approved pilot content only if church-approved; verify browser flow with approved test context and release record. If no approved real challenge exists, owner must approve one before pilot activation, never seed fictional content as real.

Game-specific additions (also freeze as A06 for each respective gate):
| Gate | Owner | A06 distinguishing acceptance |
|---|---|---|
| G06 (5%) | VERSE | Inline cloze repeated tokens, hint and first-correct logic; verify complete vertical workflow and 2/4 = 500. |
| G07 (4%) | KNOWLEDGE | Comprehension question flow, stable shuffled IDs and source explanation; 4/5 = 800. |
| G08 (4%) | MATCH | Pairing board, deselection, mismatches, keyboard equivalent; 3/4 = 750. |
| G09 (4%) | TIMELINE | Ordered cards and accessible reordering, valid permutations; adjacent swap 833. |
| G10 (4%) | WORDSEARCH | Deterministic grid, legal directions, duplicates, hints, finite generator; 4/6 = 667. |
| G11 (4%) | MEMORY | Deck flip/review intervals and separate objective typed ranked recall; 2/3 = 667, self-report earns zero rank credit. |

### G12 — Sermon journeys, publishing calendar and content management (7%)
Owner: CONTENT / ADMIN-UX / DATA.
- A01: Journey and weekly package link existing studies, sermon source, daily Scripture, memory verse, games, recap, family guides and configured events without duplicating content; member home shows actual publication schedule.
- A02: Unified calendar, draft/review/approve/schedule/publish/retire states, version approval invalidation and rescheduling, authorized admin/contributor actions.
- A03: Tenant-local scheduling/DST, idempotent publishing jobs, delivery safeguards; existing study notification behavior preserved; new sends default off, consolidated digest opt-in verified with sandbox.
- A04: Editorial approvals and manual creation of all content types, missing content gracefully omitted; no fabricated calendar data.
- A05: Deploy and verify pilot journeys/calendar; demonstrate no unintended real messages, correct publication and rollback.

### G13 — Study Co-Writer expansion (7%)
Owner: COWRITER / THEOLOGY / CONTENT.
- A01: Existing Co-Writer workflows preserved; runtime capability registry and typed schemas for journey, study, six games, Scripture/memory, family, theology review and scheduling.
- A02: Generate full weekly package or scoped item, edit/regenerate one item, visible progress and actionable failure/retry. All generation is draft; no unauthorized publish.
- A03: Verify semantic paraphrase/typo handling, ambiguity, follow-ups, unsupported requests, exact target/version, tenant authorization and no silent failures.
- A04: Deterministic validators and human review, approved translations and source provenance; bounded cost/concurrency; injection and tool permission checks.
- A05: Deploy pilot Co-Writer features, verify actual authorized generation with bounded test usage and existing workflows; no real notifications or unintended published items.

### G14 — My Growth (5%)
Owner: GROWTH / IDENTITY / MEMORY.
- A01: Saved studies, history, private reflection and prayer CRUD, memory due/review and personal best; guest vs synced member behavior transparent.
- A02: Recorded engagement activity and memory practice accurate; no spiritual ranking, no compulsory streaks, no self-report rank points.
- A03: Privacy controls, authorized data access/export/deletion and two-tenant tests; admin cannot read private journals or prayer lists by default.
- A04: Approved visual fidelity and deployment; verify pilot account and guest behavior, existing study regression.

### G15 — Community and moderation (5%)
Owner: COMMUNITY / ADMIN-UX / SECURITY.
- A01: Church prayer, answered prayer, testimony, encouragement and weekly discussions; visible audience and moderation/reporting flow.
- A02: Group access and private pastoral questions restricted to designated recipients; permission and retention policy approved, no public default.
- A03: Report, approve/hide/remove, rate limiting, audit, revocation and cross-tenant/group tests; no private data in analytics.
- A04: Deploy approved pilot community and moderation, verify test content only and privacy; block activation if consent/retention unresolved.

### G16 — Engagement analytics (5%)
Owner: DATA / QA / SECURITY.
- A01: Versioned event definitions, idempotent recording, tenant/timezone semantics and qualifying Scripture actions; games/visits separated.
- A02: Admin dashboard actual counts, explicit denominators, periods, aggregate suppression, anonymous device vs verified participant distinctions.
- A03: Deterministic fixture counts, duplicate/retry/period boundary and tenant isolation tests; no private notes or prompts; no fabricated metrics.
- A04: Deploy approved pilot analytics and verify live reporting honestly reflects available data, no unintended third-party collection.

### G17 — Member AI, full release and operational handover (6%)
Owner: MEMBER-AI / THEOLOGY / ORCH / QA / RELEASE.
- A01: Member study/sermon exploration, related Scripture, family helper, weekly recap, guided memory and approved audio overview; source citations, no unsupported claims, permission/privacy/cost controls. Any unresolved required resource decision blocks applicable acceptance, not silently removed.
- A02: One integrated end-to-end regression: guest study read/listen; admin branding; contributor creates/approves/schedules; eligible member profile choices; six games and rankings; growth/community; analytics; Co-Writer; member AI; tenant isolation and feature flags. Use targeted suites from prior gates plus this cross-module smoke, not full repeated implementation investigations.
- A03: Compare final desktop/mobile screenshots against approved designs, verify real game interactions and admin editors; resolve any material visual drift and accessibility regressions.
- A04: Production deployment verified, pilot activation status documented, rollback/runbook/monitoring/support docs and feature inventory complete. Wider tenant rollout requires explicit owner approval; pilot completion does not falsely imply all churches activated.
- A05: All mandatory gates COMPLETE; 100% verified and deployed completion, no hidden deferred scope; final owner handoff includes version, deployment links, known approved limitations, test evidence, resource changes, recurring cost changes, data changes and operational instructions.

---

## 13. Start instructions for Codex

Place this file and optional reference directory inside the repository (do not copy fixtures into production assets). Open Codex in the correct repository with the normal authorized access and deployment workflow. Use the following exact kickoff instruction:

```text
Read ROOTED_TOGETHER_V2_MASTER_UPDATE.md in full and treat it as the controlling
scope and release directive. Begin G00 immediately. Inspect the actual repository,
existing Azure/deployment setup and current capabilities before proposing changes.
Create the persistent completion ledger and specialist-agent registry. Use the
supported agent mechanism or explicit scoped role packets if unavailable.

Execute sequentially through all mandatory gates, including a real verified
approved-target deployment after each gate. G00/G01 deploy protected previews;
no production feature work before recorded owner approval of G01. Thereafter
continue autonomously through approved, unblocked gates; stop only for explicit
owner-only decisions, material unresolved facts, release authorization or failed
mandatory checks that cannot be safely resolved. Do not ask me to continue after
routine subtasks or successful gates. Keep independent unblocked work moving.

Church identity must dominate all church member homepages. Preserve existing
production study links, auth, publishing and SMS behavior. Build six distinct
playable prototypes and six separate game implementations with admin editors.
Implement voluntary anonymous, real-name and nickname leaderboard identities,
server-verified church eligibility and normalized scoring as specified.

Update COMPLETION.md, completion.json, release evidence and START_HERE.md as you
work. Never mark a gate complete without verified deployment, and never use mock
screenshots, assumed architecture or fake test results as acceptance evidence.
Use focused verification and the specified remediation budget; do not tunnel into
repeated broad testing or refactoring. Reuse existing services unless evidence
and approval justify new resources. At every gate produce the required evidence,
commit, deploy, verify, record progress and proceed to the next eligible gate.
```

### Final acceptance statement

The initiative is delivered only when the member website looks and functions like the approved church-first design, every game is visibly and mechanically distinct, every administrative workflow is usable and secure, all existing production behavior remains intact, all mandatory gate deployments have verified evidence, and the persistent completion report accurately shows 100% verified and deployed completion. No approximation of this standard qualifies as done.
