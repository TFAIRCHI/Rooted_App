# Specialist registry

- [ORCH](ORCH.md): Program orchestration, dependencies, decisions, acceptance and progress; boundary: Gate plan, approved scope, ledger; no unilateral scope expansion
- [DISCOVERY](DISCOVERY.md): Repository and Azure/deployment investigation; boundary: Evidence-based inventory, dependency map, release/rollback map
- [HOME-UX](HOME-UX.md): Church-first member desktop/tablet/mobile experience; boundary: High-fidelity home designs, interactive navigation and responsive implementation
- [DESIGN-SYSTEM](DESIGN-SYSTEM.md): Typography, tokens, spacing, components, motion, accessibility; boundary: Stable theme contract and approved component references
- [ADMIN-UX](ADMIN-UX.md): Church admin dashboard, home builder, publishing and review workflows; boundary: Admin screen designs, shared editor shell, exact preview parity
- [STUDY-UX](STUDY-UX.md): Reading, Scripture overlays, audio, sharing and archive; boundary: Reading/listening flow and content consistency
- [GAME-DIRECTOR](GAME-DIRECTOR.md): Shared game UX, distinct mechanics and content schema coordination; boundary: Game hub, common session/results contract, six visual identities; no generic gameplay template
- [VERSE](VERSE.md): Scripture cloze and word recall; boundary: Complete the Verse member game, editor, schema, game tests
- [KNOWLEDGE](KNOWLEDGE.md): Biblical comprehension and quiz design; boundary: Bible Knowledge member game, editor, schema, game tests
- [MATCH](MATCH.md): Semantic pairing and spatial interaction; boundary: Scripture Match member game, editor, schema, game tests
- [TIMELINE](TIMELINE.md): Chronology and ordering interaction; boundary: Biblical Timeline member game, editor, schema, game tests
- [WORDSEARCH](WORDSEARCH.md): Grid algorithms, selection and puzzle validity; boundary: Word Search member game, editor, schema, game tests
- [MEMORY](MEMORY.md): Retrieval practice and spaced repetition; boundary: Memory Cards member game, editor, schema, game tests
- [IDENTITY](IDENTITY.md): Tenant eligibility, member profile, privacy and access; boundary: Gaming profile, consent, opt-out, tenant authorization
- [SCORING](SCORING.md): Attempts, deterministic scoring, limits, ranks; boundary: Shared score engine, server verification, leaderboard and admin policies
- [CONTENT](CONTENT.md): Journeys, Scripture content, scheduling and delivery; boundary: Content lifecycle, package models, notifications and calendar
- [COWRITER](COWRITER.md): Runtime AI orchestration and resilient intent handling; boundary: Co-Writer capabilities, structured outputs, error recovery and review
- [THEOLOGY](THEOLOGY.md): Biblical accuracy and content provenance review; boundary: Source checks, translation controls, ambiguity flags and human approval criteria
- [GROWTH](GROWTH.md): Private learning and reflection features; boundary: Saved studies, journaling, progress and memory practice
- [COMMUNITY](COMMUNITY.md): Moderated church and small-group engagement; boundary: Requests, discussions, testimony, reporting, access controls
- [MEMBER-AI](MEMBER-AI.md): Grounded member-facing assistance; boundary: Source-backed Q&A, recap and family/memory tools; no autonomous publishing
- [DATA](DATA.md): Data model integrity, migration and aggregation; boundary: Additive migrations, event definitions, analytics/read models
- [SECURITY](SECURITY.md): Independent privacy, authorization and abuse review; boundary: Threat model, isolation tests, security findings; cannot approve own code
- [VISUAL-QA](VISUAL-QA.md): Independent visual and interaction verification; boundary: Reference comparisons and responsive/accessibility evidence
- [RELEASE](RELEASE.md): CI/CD, versioned deploy, health and rollback; boundary: Verified release evidence for every gate
- [QA](QA.md): Risk-based regression and integration; boundary: Focused acceptance results and bounded test execution

Mechanism: installed codex-cli 0.167.2 (`codex --version`, `codex --help`, `codex agents --help`). CLI supports managed worktrees and agent sessions. This session exposes collaboration.spawn_agent with scoped fork_turns=none; DISCOVERY invoked using that mechanism. No speculative project TOML agent syntax installed. Role files are task instructions, not claimed native configuration. No model override used; CLI accepts --model but does not enumerate availability in help. Inherit supported session model; do not invent availability. That sentence describes the initial G00 registry snapshot; subsequent scoped activity is recorded below.

Isolation: independent task packet only, fresh context per domain/game. ORCH serializes shared contracts and merges. SECURITY and VISUAL-QA must review independently of implementer. Restart: START_HERE, completion.json, open decisions, current TASK; reconcile git/deployment before edits.


Current scoped execution evidence: six own-game specialists refined only their assigned simulations/editors; VISUAL-QA and SECURITY independently reviewed G01.2. G02 DATA/IDENTITY implemented disabled storage/contracts; independent SECURITY reviewed and closed tenant-binding/canonical-ID findings. COWRITER repaired the inherited strict-wire baseline blocker; QA owns only the four failing legacy browser spec files. ADMIN-UX restored contextual settings navigation; STUDY-UX restored canonical phone preview at its sole caller; DESIGN-SYSTEM repaired stage-label contrast. RELEASE owns the frozen migration-byte packaging guard. Fresh fork_turns=none contexts used for new domains; same-role own-game followups retained only their own task context. Exact tasks, targets, test budgets and HANDOFFs live under gates/G01/refinement and gates/G02. No claim that every listed role ran in every gate; no invented native configuration or model override.

G01.1 mobile repair: ORCH implemented shared responsive CSS only in initiative context; GAME-DIRECTOR/VISUAL-QA /root/mobile_layout_review used fresh scoped read-only context for root-cause, seven-file diff and390/320/tablet screenshots. QA ran bounded synthetic game/editor matrix; RELEASE built clean b272c0c plus seven CSS files in Rooted_App_g011_mobile_release to exclude G02/rejected G01.2. Detailed task/review/release evidence under gates/G01/mobile-review. No game rules/content or authorization edits; no claim of six individual gameplay-agent implementation for this shared CSS repair.

G02r3 resumption: owner approved retained G01.1/mobile (D014); RELEASE /root/g02_r3_release built/restaged exact new images and6-check smoke/recovery, SECURITY /root/g02_r3_security independently compared14frozen source hashes and approved preview, HOME-UX /root/g03_home_research performed independent read-only G03 discovery (no dependent implementation). All fresh fork_turns=none scoped packets, no model override; tasks TASK-r3 and G03/RESEARCH-r2. ORCH owns preflight/control docs and D010 decision. No prior r2images or rejected designs promoted; no fabricated G03 acceptance.

G02 production RELEASE /root/g02_production_release used TASK-r4-PROMOTE + explicitownerD010; actualmigration049 andexactartifactAPI/frontendpromotion verified. ORCH independentlyrechecked24sourcehashes andevidenceconsistency, not a secondbrowserrun. G03 DATA/SECURITY research in fresh contexts frozecontracts/homepage-v1.md; nextimplementationuses newisolatedG03worktree andexclusivefileowners afterG02COMPLETE.

G03 isolated implementation context Rooted_App_member_v2_g03 / initiative/member-v2-g03: fresh HOME /root/g03_home and ADMIN /root/g03_admin implemented exclusive newfrontendfiles; DATA/API /root/g03_backend owns strictcontract/helper/routes/050/testfiles; ORCH ownsgenerator/appregistration/member-server/routes/layout/settingsaccountintegration and testharness. Independent /root/g03_security_impl reviewedactualsource andnamedrepairs withhashes, no authoredappcode; unit/PGchecks parentexecuted. Agents brieflyhitusage limits; followupresumed, no erroredturncountedassuccess. G03frontendvisual/browserreleaseacceptancepending; no livepilotpublicationfabricated.


G03 final release contexts: /root/g03_stage_release owns only the labeled loopback stage, exact-image build/manifest and stage evidence; /root/g03_visual_qa independently interacts with that stage and inspects rendered screenshots. VQ05 repair1 passed; VQ06 processed-logo repair2 passed independent actual tag5 measurements and screenshot inspection. /root/g03_security_impl independently approved final source61ec65e. Fresh fork_turns=none /root/g03_production_release received only the RELEASE role, immutable TASK-PROMOTE-r1 and relevant release/security/pilot evidence, with read-only preflight authorization followed by explicit ORCH production GO after final independent visual acceptance. No model override. Parent remains sole completion-ledger owner; no concurrent schema writers or real-account impersonation.


G04 independent research only: fresh fork_turns=none /root/g04_study_discovery used RESEARCH-r2 and STUDY-UX scoped inputs to trace existing reader/audio/archive/reference/share/progress behavior. Wrote RESEARCH-HANDOFF-r2.md only; no tests, media/provider requests, source/config/schema/session mutations or dependent implementation. G04 remains NOT_STARTED until G03 COMPLETE.


G03 owner-publication verification: fresh scoped /root/g03_pilot_activation_verify performed anonymous browser/DTO/reader checks and inspected actual1440/390/320 screenshots; found public fallback. Fresh /root/g03_publication_diagnosis used existing API readonly SQL with explicit tenant/empty permissions and pure snapshot verifier. Confirmed valid publicationv1 with saved homepage=false. No private sessions/identities queried, no job or deployment, no source change. G03 remains pending actualenabledpublication; G04 implementation has not begun.


Co-Writer priority maintenance20261129: isolated Rooted_App_cowriter_fix_20261129/fix/cowriter-upload-20261129. Fresh scoped /root/cowriter_incident_logs established exactreq-pc6 and API/worker assethashes read-only. ORCH implemented only canonicalassetpackaging/LFattribute/regression, sourcebf8380a. /root/cowriter_fix_security independently approved source then exact worker deployment diff r2; /root/cowriter_fix_browser_qa interacted with real isolated PDF/plan/three-private-draft flow and inspected screenshots; /root/cowriter_fix_release built/staged/promoted same artifact under separate API and worker GO, preserving all configuration and data protections. Usage-limited turns were resumed through followup and never counted as reviews. /root/g03_pilot_activation_verify independently verified subsequent enabled v2 on production and inspected live desktop/mobile captures. G03 closes after maintenance acceptance; G04 research/resume only, no implementation. No model override or new hosted resources.


Provider400 r3: same scoped incident roles resumed; no full-history game contexts. LOG specialist established missing provider details without private job/session queries. ORCH reproduced actual rejection/acceptance with2capped synthetic provider calls, implemented wire compatibility and strict fixture regression. Independent SECURITY found object-type proof gap before promotion, closed repair1 at1f5fa137. QA verified exact944actualPDF/three-private-draft/reload under stricter fixture. RELEASE promoted same5b4a274b API+worker, preserved all configuration/publichead, and recorded actual healthy1worker. Usage-error turns were resumed and never counted as checks. Owner Retry not observed; new phase code held.
