# G03 independent SECURITY implementation review r1

Status: **SOURCE REVIEW APPROVED after one focused repair for S1/S2; runtime and release acceptance remain parent-owned**. Independent source review under TASK-SECURITY-r1, workspace Rooted_App_member_v2_g03. This review approves no release, activation, human review, or deployment. Only this review file was written by SECURITY. No application/schema/cloud/database mutation, test execution, provider invocation, credentials/session inspection, or commit by SECURITY.

## Prioritized findings

**S2 — HIGH — revocation during an idempotency wait can bypass current authority on replay.** In `backend/src/api/member-v2-homepage-routes.ts`, both the JSON command wrapper and multipart logo command install/require current authority before calling `idempotentCommand`. In `backend/src/api/commands.ts`, that helper then waits on the idempotency advisory lock and returns a stored response without another authority check. A concurrent membership downgrade/inactivation committed while a duplicate waits can leave its in-memory capabilities authorized, allowing a privileged stored response (including draft/preview content) after revocation. Post-lock checks inside homepage mutation helpers cover cache misses only. Required repair: run a fresh resolver/require callback after the idempotency advisory lock and before lookup/replay, for all G03 commands including upload; preserve existing callers' behavior. Parent accepted this repair direction. Initial defect confirmed by source; no exploit execution by SECURITY. Repair 1 reinspection: optional authorizeAfterLock callback executes after pg_advisory_xact_lock and before the stored-response SELECT. Every JSON G03 command passes a fresh resolver/require callback with its publish flag, and multipart upload passes configure reauthorization. Existing callers retain the optional-callback default. **Resolved by source review**; parent concurrency regression execution remains independently attributed.

**S1 — MEDIUM — safe snapshot lacks the activated canonical brand commitment.** `publicHomepageSnapshotV1Schema.binding` contains bundle/configuration/appearance identities and hashes, but no activated theme revision/current canonical brand hash. `publishHomepage` changes canonical name/theme and stores those hashes in audit, while the safe snapshot contains render appearance and flags only. The private appearance hash indirectly commits desired branding, but the safe snapshot does not explicitly bind the canonical activation produced by publication. Frozen homepage-v1 and SECURITY controlling addendum require historical reviewed-brand provenance distinct from later live canonical edits. Parent accepted a bounded repair: opaque `brandActivation:{themeRevisionId,hash}` in snapshot binding computed after canonical activation, covered by the complete snapshot envelope; no desiredBrand public dump. Repair 1 reinspection: strict snapshot binding now requires brandActivation with a UUID themeRevisionId and SHA256 hash; publishHomepage computes currentHomepageBrand immediately after canonical UPDATE and adds the resulting activation hash before full snapshot serialization/hash. Public HTTP DTO still exposes live canonical branding and omits internal binding. **Resolved by source review**.

**Known parent runtime failure — not independently discovered/executed:** initial real PostgreSQL workflow failed because INSERT ... ON CONFLICT runs the BEFORE INSERT head guard before conflict handling. Current helper source now uses explicit initial INSERT / existing version-checked UPDATE for workspace and publication head. This is consistent with the exact-next-version trigger and canonical lock ordering; runtime repair verification remains parent-owned. Migration 050 unchanged at checkpoint.

## Source assessment / acceptance coverage

- Authorization / replay: contributor access invokes existing authenticate with mandatory production MFA; CSRF and active tenant membership precede commands. Resolver reloads active membership, strips unsupported stored V2 strings, derives configure from admin:manage or workspace:read+content:edit, derives publish only from admin:manage, applies global flag and UUID pilot allowlist, and installs identical capabilities on Membership and app.permissions. Legacy stored arrays/onboarding are not rewritten. Configure-only contributors cannot review/publish/restore through routes/helpers or review/publication insert policy. Locking mutation helpers reload authority after canonical/advisory/workspace/head locks. S2 repair now refreshes authority after the replay lock as described above.
- Seven new tables: ENABLE/FORCE RLS, tenant compound FKs, immutable histories, no delete policies, exact increasing workspace/head triggers. Review/publication guards require active current admin actor, exact current bundle/hash, and active current admin reviewer. Runtime migrator revokes UPDATE/DELETE on immutable-trigger tables; runtime safety checks reject owner/superuser/BYPASSRLS and readiness includes all seven tables. No new SECURITY DEFINER or DB role in 050. Live role/grant/RLS execution not performed by SECURITY.
- Public boundaries: physically separate safe snapshot table excludes author/reviewer columns. Public head SELECT reveals only tenant head; snapshot SELECT requires exact same-church current head ID and number. Private graph has configure-only SELECT. No guest permission elevation. Public query selects current head snapshot only; strict parsing and canonical SHA256 cover full payload plus church/publication/version. Integrity errors yield disabled homepage, never draft fallback. Operational integrity log omits payload/private actor details. S1 activation commitment repair is resolved; no public actor leak was discovered.
- Branding / atomicity: full strict eleven-token map, finite templates Editorial/Quiet and typefaces Editorial/Sans serif, bounded plain welcome/name, nullable same-tenant processed asset UUID. Contrast checks cover action/brand/navigation text plus page/panel text and focus. Canonical base hash covers church/name/resolved mode/tokens/asset/revision. Shared order is canonical church row, foundation advisory lock, workspace, publication head; stale base checked under lock, foundation/appearance/bundle canonicals reverified, exact review checked again. Canonical name/theme revision, private publication, safe snapshot, head and audit share caller transaction. Restore copies historical desired appearance/flags into fresh draft with CURRENT base and requires new exact review; no activation on preview/upload/restore. Later legacy edits remain canonical live presentation.
- Logo / cache / abuse: upload authenticates and checks authority before processing, limits a single supported file to 5 MB, reuses processLogo format/dimension limits/reencoded variants, and hashes actual original bytes plus MIME into idempotent request identity. No provider invocation. New private asset endpoint requires configure and returns private/no-store; public legacy logo endpoint resolves only active canonical asset, not arbitrary uploaded UUID. Existing authenticated legacy asset route remains unchanged. Protected draft/metadata and new public homepage responses use no-store. S2 upload callback now refreshes authority after processing and the idempotency lock.
- Frontend / metadata / future flags: generator uses explicit DTO allowlist; no private row canonical envelopes/reviewer IDs are registered. Builder remounts all state by church ID, access hook clears stale access and suppresses obsolete response resolution; preview clears when appearance edits or new preview loads, uses the same pure MemberHomeV2 renderer and canonical published-study reader. Server homepage fetch uses no-store and request-scoped React cache keyed by slug. Public metadata reads only published homepage DTO/canonical published study and fails closed; legacy reader fallback remains available. Only homepage appears in backend implementedModules; future flags/order cannot create undeployed destinations. No game implementation reviewed.

## Execution evidence and remaining acceptance

SECURITY performed source inspection only. Parent reported five focused unit cases PASS; initial real PostgreSQL batch reported six boundary cases PASS and G03 workflow FAIL at the head upsert guard. These are attributed reports, not independent execution or final pass claims. Parent and backend owner are coordinating named repairs/supplemental checks. Browser/responsive, preflight, hosted smoke and real authenticated pilot-admin initial publication were not run by SECURITY. Human initial publication remains an actual execution dependency; design approval is not a publication record. G03 COMPLETE and deployment acceptance belong to ORCH.

## Exact inspected-file checkpoint

SHA256 below is over actual filesystem bytes, not newline-normalized git content. Files are uncommitted candidate source. The repaired helper/routes/contracts/commands source was reinspected after backend-owner refreeze; table hashes below are refreshed to that checkpoint. No unresolved source-review finding remains. Parent runtime results may be recorded separately without treating this source approval as test execution.

| Path | SHA256 |
| --- | --- |
| docs/member-experience-v2/gates/G03/TASK-SECURITY-r1.md | 5115d4d0523115368578e15fe1593ca97fcd1e8ff6728f694469f066570f53fc |
| docs/member-experience-v2/agents/SECURITY.md | ea7cdffa4552ff5d9efa74bcbd3561545867d2ded88ce1ef42693f9022ae88f3 |
| docs/member-experience-v2/contracts/homepage-v1.md | 3b5ee16e391089673cfa0e48d315b483e9ba1276efcd6902aefb1a60ed2c100f |
| docs/member-experience-v2/gates/G03/CONTRACT-PROPOSAL-r1.md | 8b5c43dbccf5d2c37057ef85dff04fad7bdaa1f6a6a0e554865a1d38e73efb72 |
| docs/member-experience-v2/gates/G03/PERMISSION-REVIEW-r1.md | bed89f034a1f07d702cd6d334aa7666a3f4c889052fc8150c7569208f8989397 |
| docs/member-experience-v2/gates/G03/BACKEND-HANDOFF-r1.md | 7de5c520832276fa6e7cdc0d6ea727fc707d31f0aa2f1edc61ca31ab98ce2b0d |
| backend/contracts/member-v2-homepage.ts | 912ddb4718aa681d9d1636d072c5b3e85356180da935eb4eb1650f3a65e8c518 |
| backend/contracts/member-v2.ts | 384f329fb8155a74c30cd7e0f75c6861c0ee5b82b37a9f87af125df6296043b8 |
| backend/migrations/050_member_v2_homepage.sql | 72a8826d54a38efa239bdad0fc9c20c2b63b8fbb1af1f560b59cfd7157d38db8 |
| backend/src/modules/member-v2-homepage.ts | 32f767c91689fed0122e3821a18c57acb9e0a868ea15fa631d40f69e7f6719b5 |
| backend/src/modules/member-v2-configuration.ts | 886dcfd3d00b757ecd8941f50b7d26275a191945de05c3a481802b1518b09329 |
| backend/src/modules/theme.ts | 04d26585e77090b62aedb315506c55a92b51952e084ba5c1207c594b94066266 |
| backend/src/api/member-v2-homepage-routes.ts | 5ab3f56c3e8b0496848f4d98c4bdbb9aecafb488d1f96418746951635c833695 |
| backend/src/api/commands.ts | 074880f6c3ee24f4b07ebb39da74527b6340e058fe44295603ffbf09b3e33bf8 |
| backend/src/api/theme-routes.ts | dfeac7a7b06a0a9e4b59e2a4650cb6271353abe494d7a7e1d4d563001d75419a |
| backend/src/auth/routes.ts | 1f80e450dad4214eaec43d20a2b64e9a0f0a9f4e782a5ec2c9b3972992533d8f |
| backend/src/infrastructure/config.ts | 2fc012ef14a905e2533be67ef41bddb75b08aa6c5013a54bdb29e223b7d950b2 |
| backend/src/infrastructure/database.ts | 7326add1d1ef2764c9c6489a8c6a000cf2adcefd35ac0c57ce07069e1701003c |
| backend/src/infrastructure/migrate.ts | 44672b8c3070289124fc02c5afdff30e3196c82d208390feafed592d14ca4143 |
| backend/src/app.ts | bf4a908dc832012d850cefe0c84a66ecb9e4878744c334d68d11437ba4dd4ccb |
| backend/scripts/contracts.mjs | 00e3a6f7cb7f5faa2f85c03c84daac9be0663d1826ed185b6338a8f20e894be8 |
| backend/scripts/prepare-migrations.mjs | 92b4af880c5722c7c56f0a3de481aab638f353056a5ac7dcdd0be42c74fe07c3 |
| backend/tests/integration/member-v2-homepage.test.ts | 647b3801dc6fe6dbf031633740e65ee39c30b23b9c67edf15156649a1102acbd |
| frontend/lib/api.ts | e5f0283215e4a7595b794ff7f4347b7b139e518513f2791dd7ae8abc5db0e089 |
| frontend/lib/use-homepage-access.ts | b4dd6f6342e6c786af5ea8c699fb6c749b8931cc50d79f663ca3d68c136c9e68 |
| frontend/lib/member-server.ts | eb5b22e6b49598fd670e0f389bf81559bcfe31a882c88fa07ba22a814fe4aed5 |
| frontend/lib/public-metadata.ts | f29156f800f0c4b6b89f6d61ddbf5d5434b72f230c3108ed4712869002d4b615 |
| frontend/components/member-homepage-builder.tsx | 5b05de26d80b501245b0c58d89461cf959e86f96ad03d2c351564600b0a7c9c1 |
| frontend/components/member-home-v2.tsx | 0885717aa35e6f6edd9a583ea91f813c66f8a2a7ccf1af64d5ba37f20fa0eb83 |
| frontend/components/member-church-header.tsx | 90f15ea42e20817ad5911ba616356768d8c03fad7eee34854ebad70c17de3c24 |
| frontend/app/c/[slug]/layout.tsx | 8c97470ef6e00b75e0324d58360575d1eee68ef036f33b1dfbac96726e600212 |
| frontend/app/c/[slug]/page.tsx | fdf14261b8c11ae1cba708930cdb60c7f96ec0e9a63c012cbc554c468fe9139b |
| frontend/app/c/[slug]/studies/[id]/page.tsx | 6de46c8124e1f4c4145a4aac998de1c89110cc1628d9a7993b77352b50c2fde5 |



## Named integrity-contract refinement reinspection

After S1/S2 source approval, backend owner changed only the homepage helper's persisted component schema handling: appearance and bundle payloads use safeParse plus demand(409, revision_integrity); the component foundation verifier wraps only ZodError as revision_integrity409 and rethrows other failures. This preserves client input validation422, canonical/hash checks, public corruption fallback and unchanged foundation source. SECURITY inspected actual new code and the supplemental assertion source, without executing tests. Source050 remains 72a8826d54a38efa239bdad0fc9c20c2b63b8fbb1af1f560b59cfd7157d38db8. Parent reports tests pending while resetting its disposable local template after a prefinal050 bytes mismatch; no successful final runtime batch or LF-only explanation is claimed here.

Nonblocking error-contract edge sent to ORCH: direct calls to readMemberV2ConfigurationDraft in exactCurrent/saveHomepageDraft retain that existing reader's Zod422 behavior if a separately current foundation revision is malformed while the bound bundle component is valid. The new wrapper correctly translates malformed bound component storage; it does not wrap every foundation-reader call. This is no identified authorization or disclosure bypass.

Additional bounded test-source inspection (not execution): backend/tests/unit/member-v2-homepage.test.ts SHA256 9e978d310a52951dd516818f1cd23d58b359e32ca0cf00b1be352dba445c50f1

## Final error-contract edge closure

Independent final source reinspection confirms saveHomepageDraft and exactCurrent now call homepage-only readHomepageConfigurationDraft. That wrapper awaits the existing foundation reader, translates only ZodError into 409 revision_integrity, and rethrows other errors. Existing foundation source/client input parsing are unchanged. The previously recorded nonblocking current-foundation error-contract edge is **CLOSED by source reinspection**. Final homepage helper SHA256: 32f767c91689fed0122e3821a18c57acb9e0a868ea15fa631d40f69e7f6719b5. Migration050 unchanged at 72a8826d54a38efa239bdad0fc9c20c2b63b8fbb1af1f560b59cfd7157d38db8.

Final attributed execution update: ORCH reports main G03 workflow PASS, including malformed independent-current-configuration preview/save409 assertions; supplemental multipart/queued-replay revocation/reviewer-revocation/corruption PASS. SECURITY did not execute or repeat tests. ORCH reports browser walkthrough in progress. Source review remains approved with no unresolved named findings; browser/release/pilot activation acceptance remains outside this independent source approval.
