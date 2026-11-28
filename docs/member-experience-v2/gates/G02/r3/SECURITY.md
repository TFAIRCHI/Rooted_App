# G02 revision 3 independent SECURITY review

Reviewer: /root/g02_r3_security. Date: 2026-11-27. Scope: TASK-r3 and SECURITY role; source comparison and read-only release-boundary inspection. Inspected HEAD `dbba24bfcd0b120fbb05d354c08ea1546acee4b0` (control approval commit), initiative source `d099180`, prior candidate `6b32389baab84e46b12a51f0d60c65b61f6534ba`, approved mobile preview source `3d09d185f18201cef8b0f7f0021b0daa3b0249e3`.

**Disposition: PASS for unchanged disabled foundation source and restored approved preview security boundaries. No new blocking source security defect identified.** The prior internal foundation-v1 technical approval and S01 closure remain applicable. This is not staging-equivalence approval, production migration/promotion permission, activation-policy approval or a claim that G02.A04 is complete. D010 remains unresolved; D004/D006 remain required before dependent activation/permission changes.

## Independently reproduced source evidence

- `git status --short` was empty at review start; `git rev-parse HEAD` returned the commit above.
- Compared each of the 14 `sourceHashes` in historical G02/CANDIDATE.json using PowerShell `Get-FileHash -Algorithm SHA256`, lowercased and compared case-sensitively. All 14 match exactly (table below). Historical image IDs/status are not carried forward as r3 deployment evidence; that manifest explicitly invalidates the rejected-preview images for promotion.
- `git diff --stat 6b32389... -- backend frontend Dockerfile` reports only 19 preview-related paths: protected preview API report text, its unit assertion, protected preview page, gallery/game TSX/CSS restoration and removal of the two simple-gallery files. No G02 foundation, compatibility repair, migration/package, Dockerfile, old role/auth/reader or settings implementation change appears. Prior baseline coverage can be reused for unchanged dependencies; reviewer did not rerun it.
- `git diff d099180 -- backend frontend Dockerfile` has no output. Current runtime matches the frozen r3 initiative source.
- `git diff --name-only 3d09d185... -- backend/src/api/design-preview-routes.ts frontend/app/admin/design-preview frontend/components/design-preview` has no output. Preview API/page/subtree exactly match the mobile source expressly approved in design/APPROVAL-G01.1-MOBILE.md; no broadened redesign is present. Comparison of the rest of runtime against that older preview source shows the retained G02 foundation/compatibility implementation, as expected.
- `rg -n 'SimpleDesignGallery|simple-gallery' backend/src frontend` has no matches. Removed rejected runtime is absent; the protected page imports `DesignGallery` and returns it only after a successful server `memberFetch('/admin/design-preview')`.
- Read current design-preview route and its diff: authorization code is unchanged; it authenticates contributor access (existing `authenticate` requires MFA for contributor access), then demands an explicit server-only platform identity allowlist. Invalid allowlist input fails closed. Existing route retains private/no-store and noindex headers. Changed API fields are descriptive report text only. Existing production MFA logic is unchanged; local synthetic personas are not evidence of owner authentication.
- `rg` across backend API/app for member-v2 finds no new endpoint registration. Existing config references only disabled deployment parsing; unchanged foundation module still requires configure capability for drafts. No new public availability, automatic grant, publish path, score acceptance or provider invocation was introduced.
- Read-only search of preview components for network/storage calls found existing Memory sessionStorage sample state; no fetch/sendBeacon/provider URL was found in that subtree. Preview state is not a V2 persistence/publication grant.

Exact current source SHA-256 (all equal historical reviewed candidate):

| Path | SHA-256 |
| --- | --- |
| `backend/contracts/member-v2.ts` | `0e2c686ac67d51b7d0cc1190936b7cf9fb1cad72a3139de4dec4eb8e0fe93df5` |
| `backend/contracts/study-workflow.ts` | `4a779eb312f795f842f94a26785af6600950fb3e18415aaea14a51e310ba8039` |
| `backend/migrations/049_member_v2_foundation.sql` | `3ec88fdb2731634185eb6bd2edc41ef193232325f915491c51bb8dda08d15bb8` |
| `backend/migrations/checksums.json` | `713716727d5c5dd038e076e704331201acdcc8451649bdeeb1b1d3ab8469196f` |
| `backend/scripts/prepare-migrations.mjs` | `deb5f23decd9fbdab04f37f9635eb3ae76709b6234b3caec842e5bedd5cf75f7` |
| `backend/src/infrastructure/config.ts` | `a270cee53a1f836c1233a3fb84095bca3f33bce27743784cf96fd4b19c7d1122` |
| `backend/src/infrastructure/database.ts` | `e4eff80b2b3d6d261431e4b158576c3a21fa80bf81ff28ac14f7a6008e794aa8` |
| `backend/src/integrations/study-workflow.ts` | `42d3cdff743461d8b3e7ccc33e658aeeab08ad772e74b5a43c07fefb8557a403` |
| `backend/src/modules/member-v2-configuration.ts` | `922281c2623b27830bbeabca8ce17c4ef57a1c72591cb77222ea2bd5cd8d8c38` |
| `backend/src/modules/member-v2-private.ts` | `79d639e05d4f7fa5469c884af64cbb12477a0e9305c2addf6a721af974fadc7b` |
| `Dockerfile` | `c65b34cd2f07adb27a23a110ff274f23271c2e8ad3ea4e26a02702bb68100bb3` |
| `frontend/app/studio-stages.css` | `dfd937fe6df7552a6f64f803598daf63e83c9f21b6f726538e601ee1509a8bd4` |
| `frontend/components/content-editor-with-preview.tsx` | `fa26d3e04e4e22ae57f64d1fde088378314c08d6a27d91f5a6ec3812505ea05a` |
| `frontend/components/settings-view.tsx` | `a332a11571638ef4e6363c17a141d62caa9fe1ded8cafa13a50ae0ddb1d815df` |

## Scope and remaining evidence

Read TASK-r3, prior SECURITY-CANDIDATE review/addenda, historical RELEASE/CANDIDATE, isolated-env.mjs, run-isolated.ps1, bootstrap-isolated-stage.mjs, owner mobile approval, independent mobile REVIEW and applicable DECISIONS entries. Historical RELEASE describes G01.2 recovery images and old candidate; it is historical evidence, not the current recovery authority. TASK-r3 requires newly built unique backend/frontend images, restored approved G01.1 recovery API, existing labelled loopback containers, synthetic stage database and flags/providers off. RELEASE/ORCH must record exact r3 artifacts and one scoped smoke/recovery result before a renewed concrete D010 request.

Unchanged harness checks loopback PostgreSQL port54349, allowed disposable DB names, dedicated Docker initiative label, external services false and disables implicit .env loading. Bootstrap requires test mode, providers off, host.docker.internal:54349, synthetic stage name and refuses baseline initialization into an existing public schema; verify mode asserts zero V2 grants/configuration and forced RLS. It is a fixture-only helper, not production migration authorization. No script was executed by SECURITY.

Acceptance evidence: G02.A01/A03 source-level disabled contract/isolation approval is retained via exact hash identity. G02.A02/A04/U01 existing access/public reading, actual new-stack availability and recovery require RELEASE/QA execution evidence; no independent execution claim is made here. Prior S02 limitation remains accurately bounded: synthetic migration labels alone do not demonstrate actual legacy roles/public reading. Prior S03 remains a future integration boundary: publication readers must verify canonical revision integrity before projection/availability; no publication source currently exists.

D010 is an environment-equivalence/promotion decision, not a newly discovered source defect. General continuation/mobile design approval resolves D014 only and does not silently approve D010. D004 privacy/consent/retention and D006 contributor authority remain open before affected activation. This review does not add grants, enable modules or resolve those policies. No G03 implementation is approved by this artifact.

## Reviewer actions and handoff

PASS: source hash identity, restored preview identity, absence of rejected simple-gallery runtime, unchanged authorization and disabled foundation boundaries. NOT RUN: unit/integration/browser tests, image builds/inspection, database queries/migrations, cloud actions and deployment. No environment/secrets were inspected. No app/source/test mutation, provider/identity request or commit was performed. Only `docs/member-experience-v2/gates/G02/r3/SECURITY.md` was written. Contract: internal foundation-v1. RELEASE/QA own exact r3 build/deployment/recovery evidence; ORCH owns final controls and D010 request. Any runtime change after this freeze requires a scoped comparison before carrying this approval forward.
