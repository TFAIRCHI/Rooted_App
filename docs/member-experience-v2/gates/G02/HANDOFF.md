# Current G02 release state - revision3

Owner explicitly approved retained G01.1 with mobile repair (design/APPROVAL-G01.1-MOBILE.md). Design hold resolved; G01 COMPLETE. G02 rebuilt at dbba24b into new production images retaining this approved preview. Current authoritative candidate, six-smoke/recovery results, independent SECURITY and staging proposal: **r3/CANDIDATE.json, r3/RELEASE-HANDOFF.md, r3/SECURITY.md, r3/STAGING-EQUIVALENT-PROPOSAL.md**. G02 BLOCKED solely before promotion on D010 explicit local-equivalent approval, now requested against this actual verified deployment. No new resources or production049/app deployment. G03 has read-only research only.

The following original record is historical and superseded; its rejectedG01.2 images, approval request and recovery references must not be used for promotion. Preserve it as prior evidence, not current instructions.

---

# G02 durable handoff — D010 decision pending

Source6b32389baab84e46b12a51f0d60c65b61f6534ba; documentation fdb88e6 and later control reconciliation. Gate BLOCKED; A01/A02/A03 verified, A04/U01 await approved staging/equivalent plus production promotion. Fixed progress17.6% verified/14% deployed,2/18 complete. No production049 or G02 app deployment.

Read TASK-r2, RELEASE, CANDIDATE.json, SECURITY-CANDIDATE, TEST-EVIDENCE and STAGING-EQUIVALENT-PROPOSAL; own role packets for new tasks. All33 browser cases covered with bounded focused repairs; all72 integration cases covered; units/tooling151 covered; final lint/typecheck/build pass. Individual owner HANDOFFs document actual commands. RELEASE specialist hit usage limit after partial packaging work; ORCH serial RELEASE completed read-only guard, tests3PASS and independent SECURITY review. No failed agent success fabricated.

Exact images and local resources are recorded in CANDIDATE.json/evidence/local-stage-state.json. Frontend localhost3322; labelled API4402/old-image recovery4403/PostgreSQL54349 all127-only; private Docker network. Canonical synthetic staging database initialized from exact packaged001–048, then unmodified image migrate applied049 with identical old-state hash. Flags/providersOFF, new grants0. Existing development fixture sign-in only; no live identity credential copied or production MFA changed.

Existing production remains verified G01.2 at /admin/design-preview. Platform subject grant count1 unchanged; worker unchanged. READ ONLY migration inventory via existing manual job confirmed48 applied; persistent job template unchanged. Existing7-day backup observed. No SQL source/history rewrite; raw checkout line-ending differences are not artifact mismatches. Build assertion pins expected49 hashes after existing LF copier. Do not bypass checksum checks or invoke an old migration image during rollback.

Next exact action: obtain explicit owner answer to D010 staging-equivalent question already issued. Approval authorizes this verified local deployment as staging, then SAME artifacts through existing ACR/manual migration/API→frontend production workflow with new features disabled. Record immutable registry digests/revisions and health/access/public-study/flag/grant checks; close G02 only after actual verification, then G03 automatically. General silence is not approval. D004/D006 activation policies remain unresolved for later owning gates; D011 inherited calendar warning belongs to later UX, not falsely fixed here. Main dirty application preserved; only initiative docs mirrored to main workspace.

LATEST OWNER DECISION: current G01.2 explicitly rejected (design/REJECTION-G01.2.md). Previous completion/continuation language is superseded. G01 reopened; rollback destination pending; no rollback executed and no further promotion. Staging approval alone does not resolve rejected design.

LATEST: owner selected G01.1 restoration; rollback verified COMPLETE (gates/G01/rollback/RELEASE.md). G01.2 remains rejected. Old G02 artifact/proposal is invalid for promotion until rebuilt/restaged from restored G01.1 source. Further rollout on hold.
