# Co-Writer incident — R3 deployed, owner retry pending

**Current disposition: COMPLETE.** The owner confirmed the actual Co-Writer retry succeeded after R3. The pending statements below are historical. See incidents/cowriter-20261129/OWNER-ACCEPTANCE.md.

Current status: API and worker cwschema-fix-1130 run exact accepted registry5b4a274bd52fa060539008ce2d9510972e162655d56c4003aa868757cd6477a5/source1f5fa137. The original packaging and worker repairs below were partial: a subsequent owner run exposed a full-day schemaHTTP400. R3 reproduced that rejection with the actual provider, corrected it, verified HTTP200 acceptance, passed strict-fixture PDF/three-private-draft tests and deployed the same artifact. See RELEASE-HANDOFF-r3.md and provider-r3/release/production-verification.json.

The accepted provider probe intentionally capped output at32tokens; it proves schema acceptance, not full live generation. Exactly2syntheticrequests, no real sermon data/store, measured accepted usage1423input+32output. Deployment/smoke provider calls0 is separate from those2validation calls. Direct production Node execution remains unverified due Azureconsole404; exact immutable image/no-overriding-mount proof passed.

Use Retry failed draft step once in the existing conversation. Notes, confirmed dates and plan remain preserved; no new plan or PDF upload is needed. Actual owner retry after R3 is NOT OBSERVED, so the priority workflow/G03 universal acceptance remains open and G04 implementation stays held. Public homepagev2 activation is already verified; no repeat publication is required.

## Earlier repair record (historical)

Sourcebf8380abdfe3f9ef063920c25ee46461cdc29f53; exact accepted image2a428ae27b6ca371dd8ed2edb00baa3d7992bbc556797d971de820c315a3f018; registrybff5443679c4270dfa51848eaf75c35eae23978c9395328a0c6f7b42705b0ec2.

Exact request req-pc6 failed because the packaged KJV corpus had CRLF bytes while the strict resolver expected its canonical LF digest. The copier now restores only CRLF pairs, requires the unchanged digest and rejects modified text; a narrow source LF attribute prevents recurrence. Scripture words and runtime integrity requirements are unchanged.

The older worker also rejected valid nullable optional fields from the current response contract. Separate r2 evidence, independent review and explicit promotion aligned it to the same accepted image tested as the stage worker. Worker command, environment, provider settings, budgets, identity, resources, scaling, queue claiming and permissions were preserved. No production migration was run.

Isolated verification passed: copier3, resolver/source2, comprehensive PostgreSQL workflow1, strict-wire/date/source4; actual Chrome PDF extraction/submission, plan/reload/confirmation and exactly3 private unapproved/unpublished fixture drafts. Two harness corrections are preserved. No claim of live AI quality or owner-content generation is made. Exact source and actual image bytes were independently reviewed.

Production APIcw-kjv-fix-1129 is Healthy/latestReady/100%. Workercw-compat-fix-1129 is Healthy/latestReady with one active replica and zero technical crash markers. Single-mode convergence needed no manual deactivation. Both use the same accepted immutable image, with no Scripture-path mount overrides. Public homepagev2/config2, snapshot/theme, frontend, migration job, authentication and preview setting passed preservation checks. Existing public studies and protected preview passed smoke. See release/production-verification.json and RELEASE-HANDOFF.md.

Direct postdeployment Node execution was unavailable: Azure management WebSocket404 occurred before code execution. It is not credited as a pass. Exact-artifact resolver/preparation succeeded locally; production immutable image binding, health and absence of overrides were verified. No live test provider calls, content creation, session impersonation or role change. Actual owner retry remains NOT OBSERVED.

The owner can resend the existing PDF/message; normal review/confirmation still governs draft generation/publication. G03 enabled-homepage activation also passed independent verification and closes separately. No G04 implementation ran during this priority repair; gates/G04/RESUME-r3.md prepares the next context.
