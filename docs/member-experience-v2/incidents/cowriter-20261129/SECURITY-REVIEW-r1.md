# Co-Writer packaging repair — independent security/source review r1

Decision: **APPROVE inspected source for candidate promotion**, subject to the orchestrator's required build, integration, artifact, and deployment acceptance checks. No source/security blocker found. This is not production, browser, or owner-workflow approval.

Reviewed in isolated worktree `Rooted_App_cowriter_fix_20261129`, branch `fix/cowriter-upload-20261129`, HEAD `b41bd0d4ccfbaed97ea3879257e9afb2464b1b5d`, against the uncommitted candidate files below. Read `TASK-r1.md`, `LOG-DIAGNOSIS.md`, actual copier diff, new attributes/test files, unchanged runtime resolver, backend build command, and Dockerfile. No tests were repeated and no deployment, credentials, cloud writes, or live content operations were performed by this reviewer.

## Findings

- The production request diagnosis establishes the exact immediate `KJV corpus digest mismatch` exception for `req-pc6`. It does not establish PDF or provider failure. Deployed API/worker asset hash observations supplied by orchestration are contextual evidence; this review did not independently access deployed assets.
- The copier changes only the named `kjv-1769-vpl.txt` asset. Buffer-to-Latin1-to-Buffer is byte preserving; the sole transformation removes CR bytes immediately preceding LF bytes. It does not decode/re-encode UTF-8, normalize whitespace, alter Unicode, or replace Scripture words. Arbitrary text changes, BOMs, isolated CRs, truncation, or any other resulting byte difference remain subject to the exact pinned SHA-256 check.
- The post-transformation digest must equal `7f46250da578d6256d195475c4c94b3909665fc7712efaf1989a58c38bf3c69e` before the corpus is written. A mismatch throws and fails the existing backend build and Docker build stage. No permissive fallback or alternate accepted digest is introduced. A reused local dist directory could retain an older file after a failed build, but the build still fails and the runtime digest check remains intact; failed builds must not be promoted.
- The runtime resolver has no diff against runtime source `61ec65e` or HEAD. Its strict digest check remains the same. Migration copying is unchanged, and other `.txt` assets retain their existing byte-copy behavior. No API/auth/database/provider/cost/schema/member UI behavior is changed by the inspected diff.
- `.gitattributes` applies `text eol=lf` only to this source asset; `git check-attr` confirms both attributes. The inspected source corpus bytes exactly match the existing HEAD git blob and the pinned digest. The worktree corpus appearing modified in status is not evidence of changed Bible content: direct byte comparison to the HEAD blob returned equality.
- The new regression executes the actual copier in generated temporary trees and checks LF/CRLF success, exact packed digest, tamper rejection, and migration fixture output. This review inspected the tests; reported passes remain orchestration evidence, not reviewer executions. The test is outside existing unit/integration script globs and must be run explicitly as part of the targeted check.
- Native Windows cleanup resolves the actual generated temporary directory and OS temp parent, requires immediate-parent equality plus the fixed `rooted-scripture-package-` basename prefix, then removes only that resolved target. The candidate contains no shell-based recursive deletion or computed unchecked deletion path. These guards are appropriate for the test's own generated directories.

## Inspected on-disk SHA-256 values

| File | SHA-256 |
| --- | --- |
| `.gitattributes` | `a3d542d7c6e39f95cbac734d7462fcfa6a97ab352bfb57a34b675332cac0acd1` |
| `backend/scripts/copy-assets.mjs` | `d3c43cc9301c2ef3cb1ed82670c9158ff3d9e04f11048617d628a273a305e7b0` |
| `backend/tests/operations/scripture-packaging.test.mjs` | `81cae3c66c78a7609b84b40a726370856dd0c6a8920209dac54a47a25745bdec` |
| `backend/src/integrations/kjv.ts` | `25eeacfcb3904621de106be41595f2a253d0e4c5b8a2f4ec2ffcf93508449ddb` |
| `backend/scripture/kjv-1769-vpl.txt` | `7f46250da578d6256d195475c4c94b3909665fc7712efaf1989a58c38bf3c69e` |

Approval is bound to these inspected bytes and the described scope. Production artifact digest, unchanged deployment configuration/worker/grants/schema, rollback target, and actual owner retry remain the orchestrator's release evidence responsibilities. This review makes no claim that the owner's three-study workflow has succeeded.
