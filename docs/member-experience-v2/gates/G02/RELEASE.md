# Current G02 release state - revision3

Owner explicitly approved retained G01.1 with mobile repair (design/APPROVAL-G01.1-MOBILE.md). Design hold resolved; G01 COMPLETE. G02 rebuilt at dbba24b into new production images retaining this approved preview. Current authoritative candidate, six-smoke/recovery results, independent SECURITY and staging proposal: **r3/CANDIDATE.json, r3/RELEASE-HANDOFF.md, r3/SECURITY.md, r3/STAGING-EQUIVALENT-PROPOSAL.md**. G02 BLOCKED solely before promotion on D010 explicit local-equivalent approval, now requested against this actual verified deployment. No new resources or production049/app deployment. G03 has read-only research only.

The following original record is historical and superseded; its rejectedG01.2 images, approval request and recovery references must not be used for promotion. Preserve it as prior evidence, not current instructions.

---

# G02 release candidate — blocked on D010

Requirements G02.A01–A04/U01; design G01.1 approved and G01.2 refinement verified/deployed. Candidate v2-g02-foundation-20261127-2; source commit 6b32389baab84e46b12a51f0d60c65b61f6534ba. This record distinguishes actual isolated preparation from the required approved staging/production releases. G02 is NOT COMPLETE.

Exact local artifacts: backend873ec0348be4faf076602ce9b9b361bc9c7090dc7081d55c321b4eb1def032e6; frontend2f4834431cdf71079b4d01e66e1a62851702f89c62a76882e35f438e57bfdad6. Docker Linux amd64 builds passed. Backend build asserts49 exact packaged migration hashes against actual production001–048 and candidate049. No historical SQL/source or production checksum record modified. Existing copier already supplies canonical LF bytes; read-only guard protects future packaging.

Actual isolated deployment: localhost3322 frontend,4402 API,4403 accepted-image recovery API,54349 PostgreSQL17.11; all host bindings127.0.0.1, private labelled Docker network. Canonical database in evidence/local-stage-state.json is synthetic and independent of live records. Existing development credential fixtures only, no production identity credential copied; production Entra/MFA unchanged. V2 deployment flagfalse/providersfalse, new capability grants0, configuration rows0. Four-case exact-stack browser smoke plus actual settings navigation passed.

Actual exact packaged upgrade: initialized fresh isolated DB001–048 from image and frozen production hashes; seeded old synthetic rows; ran unmodified image migrate command to apply049. Old-state hash before/after identical,49 hashes correct, new RLS enforced. Old accepted G01.2 app image runs on additive049 schema; readiness/public-reading200. No data-dropping rollback needed. Synthetic bootstrap/migration URLs have explicit host/port/name guards; test harness disables implicit .env and validates all runtime/admin aliases.

Preflight: typecheck/contracts/root lint/build pass; frontend70/backend74/operations7 cases covered with focused repairs; PostgreSQL72 covered with a13-case fixture alias correction; browser33 covered26+5+2, no broad repetition or deleted assertions. Independent SECURITY approval; source/contrast/reader/settings role handoffs. Raw logs/screens/reports in evidence. No hosted CI run, physical-device or live paid provider call claimed. Existing calendar false-warning D011 remains assigned to its owning later UX gate, not introduced or silently marked fixed by G02.

Production READ ONLY execution rooted-migrate-9dekhut returned48 applied migration names/checksums, no church records. Same existing manual job image/resources/secret references; command override ran BEGIN READ ONLY/SELECT/ROLLBACK only. Persistent job definition remains node dist/src/infrastructure/migrate.js with original image. Initial override lacked required image and was rejected before execution. PostgreSQL17 Ready; existing7-day backup, earliest restore date2026-11-21T00:47:24.642944+00:00 at observation. No production schema migration, application update, role change, message, new Azure resource or restore performed for G02.

Promotion after D010: existing ACR push exact images; existing manual rooted-migrate execution override with accepted backend image, existing migration secret references and normal migrate command; only049 pending. Verify execution/checksum/schema, update API by immutable registry digest, readiness/build identity/grant fingerprint/tenant flags, then frontend and public-read/auth smoke. Keep worker and settings unchanged. Record actual production digests/revisions/UTC and completion only after verification. Do not enable new modules or assign V2 capabilities.

Recovery: accepted G01.2 API registry digest9a5577969f7afe6a211ad15616ac0300a0203084d419509c3c529b59409cb837, frontend91671518ea55892512b58eb0d58ffabf7d8e813aab15419b48f7328a8fd8ab26. Restore app images with new flags off, retain additive schema and existing grants. Do not run old migration code or delete tables/data during rollback. Transactional049 failure/recovery is already fixture-tested. No production rollback invoked.

Final current status BLOCKED solely by D010: master §11 requires existing staging or an explicitly approved equivalent. See STAGING-EQUIVALENT-PROPOSAL.md for concrete no-new-Azure-resource option. Verified implementation17.6%, deployed14%,2/18 complete. G03 dependent implementation waits for G02 required staging/production verification.
