# G01.1 mobile game repair — verified release

Owner reported all six Bible Games cramped and unplayable in built-in Mobile view after approved rollback. Reproduced on desktop1440 selecting390px Mobile: Verse play column57px beside260px sidebar, Knowledge47px beside230px reference, Word Search49px board beside220px word bank. Existing device clipping meant page-level no-overflow checks missed the defects. Before screenshots and geometry retained.

Repair names existing inline-size device container `design-preview`. Six game CSS modules now use named container width queries and cqw sizing rather than browser media widths/vw. Their original responsive layouts activate in simulated widths as well as real phones. Timeline vertical breakpoint widened to900px after one targeted tablet failure. Existing G01.1 styling, content, rules, scores, editors and synthetic-only data preserved. Seven CSS files changed; no application logic, backend, authentication, persistence or member UI edits.

## Release isolation

Clean detached worktree `C:/Users/tyler/Documents/Rooted_App_g011_mobile_release` created from exact G01.1 b272c0ca4b357ce4db4753b668e7a26544e83600; only seven repaired CSS files copied. Release source commit3d09d185f18201cef8b0f7f0021b0daa3b0249e3. This prevents local G02 candidate changes or rejected G01.2 from entering the image. Main dirty application untouched. Initiative context retains same seven CSS changes for restart coherence.

Built existing Docker frontend target linux/amd64 with BACKEND_URL=http://rooted-api and ROOTED_PUBLIC_ORIGIN=https://rooted-together.com. Existing ACR token refreshed through password-stdin after expired-auth push failure; no credentials written to evidence. No resources provisioned, database migration, provider operation or notification.

- Local image: rooted-frontend:g011-mobile-20261127-1, sha256:870bd559a8dca10a4c81a9d5c2a8406b312123b33c7094a5102e508b06de7f50.
- Registry/deployed image: rootedtogethercr-dudpd0aebzeqewa2.azurecr.io/rooted-frontend@sha256:1f2eb85ab9a2216fe16c9c85eee18af68b606232d01ea901b8cb7f508b4b2722.
- Frontend revision: rooted-frontend-centralus--g011-mobile-1127; Healthy, Running,1 replica, latestReady and100% latest traffic verified before smoke.
- API remains rooted-api--g011-restore-1127, original G01.1 digest4775931534de01ca6feec88ce02b37e7ed7222b58614df88a4b83c814ba89568. Worker unchanged. Exact state in production/deployment.json.

## Verification

Frontend lint/typecheck and clean production build pass. Scoped matrix35/36 initially passed; named Timeline tablet failure repaired once and targeted full score833 run passed. All six full score scenarios passed at simulated320/390 and actual320/390, tablet768 and desktop1440. Expected scores500/800/750/833/667/667 preserved. Twelve editor flows (six at each320/390) apply edits to actual playable previews. Zero browser runtime errors. Read-only independent visual review of all six390px and320px screenshots plus tablet Timeline found no blocked controls, clipping or overlap; REVIEW.md records remaining normal horizontal Timeline behavior above900px and dense Word Search grid with existing large-control coordinate alternative.

Deployable image itself passed twelve mobile full-game scenarios through local synthetic authorization fixture. This fixture neither uses real sessions nor certifies owner production login. Live production browser smoke after readiness: locked preview200; anonymous API401; no-store/noindex; auth flags unchanged; public homepage/church/existing reader200;1440/390 locked-page overflow checks pass. Exact live static CSS bytes hash6a3a24113d5b1ee4703e1293710d5de2aad86e3b3d75ba08185b6cb516d053f2 matches tested image (eight named width queries); see asset.json and production/results.json. No authenticated owner session read, minted or claimed tested; existing platform authorization/MFA unchanged.

## Recovery and next action

To reverse only this repair, use existing Container App image update to original frontend digestcbca138e8a14e94268097e644f53f27967b29d834e308bdca16634d3837997f6 with a unique revision suffix; verify health/latestReady/traffic and smoke before marking restored. No backend/data rollback required. Historical rollback RELEASE remains accurate for that event; current frontend supersedes that image with this CSS-only repair.

Owner can refresh https://rooted-together.com/admin/design-preview, choose Bible Games then Mobile. Broader rollout remains on hold pending design review. No renewed approval for rejected G01.2 or stale G02 candidate is inferred. Gate/criterion percentages unchanged; this closes the reported mobile layout defect, not remaining initiative gates.
