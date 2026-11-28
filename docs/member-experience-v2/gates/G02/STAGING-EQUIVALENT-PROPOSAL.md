# Current G02 release state - revision3

Owner explicitly approved retained G01.1 with mobile repair (design/APPROVAL-G01.1-MOBILE.md). Design hold resolved; G01 COMPLETE. G02 rebuilt at dbba24b into new production images retaining this approved preview. Current authoritative candidate, six-smoke/recovery results, independent SECURITY and staging proposal: **r3/CANDIDATE.json, r3/RELEASE-HANDOFF.md, r3/SECURITY.md, r3/STAGING-EQUIVALENT-PROPOSAL.md**. G02 BLOCKED solely before promotion on D010 explicit local-equivalent approval, now requested against this actual verified deployment. No new resources or production049/app deployment. G03 has read-only research only.

The following original record is historical and superseded; its rejectedG01.2 images, approval request and recovery references must not be used for promotion. Preserve it as prior evidence, not current instructions.

---

# D010 — concrete isolated staging equivalent

Source candidate: 6b32389baab84e46b12a51f0d60c65b61f6534ba.

Recommendation: approve the verified local Docker deployment as the G02 staging equivalent allowed by master §11. No dedicated hosted staging target was found. Existing production preview remains exclusively the protected Azure /admin/design-preview. No new Azure resource or recurring Azure cost is proposed.

Reviewable local deployment: http://127.0.0.1:3322, accessible on this computer only. Separate API/rollback ports4402/4403 and PostgreSQL54349 also bind127.0.0.1. A private, labelled Docker network supplies rooted-api:80 to preserve the immutable frontend's baked proxy routing. Dedicated staging database name is recorded in evidence/local-stage-state.json; it contains only two synthetic churches and existing development fixture accounts. It has no production database connection, production credentials, real church scores/content/schedules or external provider access.

| Artifact | Exact local image ID |
|---|---|
| Backend v2-g02-foundation-20261127-2 | sha256:873ec0348be4faf076602ce9b9b361bc9c7090dc7081d55c321b4eb1def032e6 |
| Frontend v2-g02-foundation-20261127-2 | sha256:2f4834431cdf71079b4d01e66e1a62851702f89c62a76882e35f438e57bfdad6 |

Both are final Dockerfile production artifacts. The isolated environment supplies test-only configuration and existing synthetic credential sign-in; production Entra/MFA requirements remain unchanged and have separate passing production-mode session tests. This is explicitly an environment equivalent rather than a claim to replicate Azure networking or the live identity tenant. All new module flags and external services remain OFF. No new capability assignment, enrollment or V2 publication occurs.

Actual verification: all33 existing browser cases covered by26 baseline passes,5 first focused repair passes and2 final focused passes; all72 PostgreSQL integration cases covered with a13-case test-URL correction; frontend70/backend74/operations7 unit and tooling cases covered, plus focused source checks/typecheck/build. No broad repeat. Independent SECURITY approved the disabled contract and narrow compatibility changes. Exact final image stack passed guest/public reading, existing contributor/admin/member boundaries, cross-tenant denial, no new grants, protected-preview denial and actual four-section settings navigation.

Actual packaged upgrade: a new isolated database was initialized from the image's exact001–048 bytes, matching production's48 recorded checksums. Existing fictional churches/memberships/studies were seeded before upgrade. The unmodified image migration command applied049; preserved-state hash before/after is identical a2e4d9e2445e7b89c6eccd51289c9ca54d7eba14ab7a16dc0141e2fa779434a3. Both new tables force RLS; published pointer remains NULL and new capability grants0. The accepted G01.2 backend starts and reads against this additive schema, verifying application rollback without dropping data. Production backup retention is7 days; no restore/new server was provisioned.

Historical SQL/source and database checksum records are untouched. The existing asset copier already creates canonical LF runtime files; a new read-only build assertion pins all49 packaged hashes and rejects unexplained edits. Read-only Azure migration metadata inventory confirmed001–048 applied; no production migration has run.

Approval would authorize treating this existing isolated deployment as staging for G02, then promoting the SAME accepted artifacts through existing ACR/Container Apps/manual migration job after final preflight. Migration049 only; all prior production hashes match. Backend first, readiness/version/tenant checks, frontend, public-study/auth smoke, completion report. Worker/provider settings and real roles remain unchanged; new features stay disabled. Application rollback uses accepted G01.2 digests while retaining additive schema. No destructive rollback or live notification test.

If a hosted staging target is required instead, supply an existing authorized isolated target or approve a separately costed resource plan. No additional paid resources will be provisioned without that decision. Until D010 is resolved, G02.A04/U01 and production foundation promotion remain blocked; G03 implementation cannot start. This document does not claim staging approval or gate completion.

LATEST: owner selected G01.1 restoration; rollback verified COMPLETE (gates/G01/rollback/RELEASE.md). G01.2 remains rejected. Old G02 artifact/proposal is invalid for promotion until rebuilt/restaged from restored G01.1 source. Further rollout on hold.
