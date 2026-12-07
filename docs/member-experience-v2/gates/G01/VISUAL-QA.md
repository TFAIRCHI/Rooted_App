# VISUAL-QA — G01 independent review

Date: 2026-11-26. Contract: `contracts/design-simulation-v1.md`; role: `agents/VISUAL-QA.md`. Reviewed candidate G01.1 as a proposed design. No approved visual reference was supplied to this reviewer; this is a rendered-quality and interaction review, not a claim of owner approval or reference fidelity.

## Evidence inspected

Used `view_image` to inspect actual browser PNGs in `evidence/`: home-1440, home-390, home-320; game-1-intro through game-6-intro; studies, profile-ranks, church-admin, my-growth, community, study-helper and progress. Re-inspected regenerated home-320 and home-390 after parent tile fix. Desktop evidence shows clear hierarchy, consistent forest/paper palette, distinct game identities, readable heading wraps, and no overlapping member content. Mobile evidence now shows full-width artwork over game tile text; the earlier artwork-sliver defect is resolved in regenerated captures.

## Actual browser checks

Command: `node docs/member-experience-v2/gates/G01/visual-qa.mjs` (exit 0). Chromium executable: installed Chrome; 1440×900 and 320×844. Only local `127.0.0.1:3312` fixture cookie used. No credential, database, provider or production interaction.

- PASS — Memory practice: ratings initially disabled; focused card + Enter reveals passage; Good unlocks/records the rating, advances to card 2/3, announces next review three days later, and reduces due count to two. Practice remains explicitly separate from rank.
- PASS — Knowledge: checking without selection announces corrective feedback; focused correct radio + Space followed by Check answer reveals correct state, explanation and source.
- PASS — Timeline: focused Move later + Space moves Abram to position 2 and announces the change.
- PASS — Homepage builder: edit synthetic name, publish demo configuration, Restore previous enabled, restore returns church-name input to Victory Baptist Church.
- PASS — 320px member menu opens and closes. Home, Memory, Knowledge and Timeline have document scrollWidth 320 at innerWidth 320.
- PASS — zero browser page errors in this targeted batch.

## Findings

1. LOW — Mobile weekly-study links have 36–38px rendered heights at 320×844, below the 44px target used by the simulation contract. The entire rows are clickable but closely packed in `evidence/home-320.png` and `home-390.png`, in “Your week in the Word.” Increase their minimum height to 44px. Gallery device controls also measure 38px, although these belong to review tooling rather than member gameplay.
2. LOW / evidence environment — Next development indicator overlaps church subtitle at 320px and hero text at 390px (`evidence/home-320.png`, `home-390.png`). This is present in the supplied local development captures. Parent reports production build omits it; production capture verification remains with parent. Do not treat this as a member UI feature defect if absent from production.
3. RESOLVED — Earlier 320/390 game illustrations collapsed into slivers because of inherited button flex layout. Current regenerated home evidence shows proper stacked illustrations and text. Live 320px tile measures 130px wide with computed display:block.

No blocking functional defect reproduced within the tested paths. This statement is limited to this targeted review, not all game completion/editor states.

## Not run / limits

No screen-reader session, automated full contrast audit, touch-device hardware session, complete six-game finish/replay matrix, full editor validation matrix, or deployed-browser pass. Existing domain captures primarily show Visitor fixture; eligible-member community and ranking interactions were not independently exercised. Parent owns consolidated tests, fixes, required preflight and deployed verification. No UI/shared source files changed by this reviewer.

Files authored: this report and `visual-qa.mjs`. Script intentionally asserts behavior without changing canonical screenshot files. Browser screenshots remain proposed design evidence; no approval is inferred.

## Final production-artifact focused check — source b272c0c

Parent identifies localhost3312 as the exact Linux production Docker candidate. Independently re-opened canonical `evidence/home-320.png`, `home-390.png` and `game-6-intro.png` with `view_image`. The development indicator is absent; no overlapping subtitle/hero text remains. The mobile game illustrations retain the repaired stacked layout. Memory intro retains clear separation between practice and recall, and explicit demo/rank boundaries. No new visual defect observed in this focused check.

Re-measured the previously flagged targets in actual Chrome at 320×844 and 390×844 using the same localhost-only fixture context. Each of the three weekly-study link buttons measures exactly44px high at both widths. Each of the four gallery device buttons measures exactly44px high at both widths. Prior finding1 is RESOLVED. Prior finding2 is RESOLVED in the production-artifact screenshots. Prior finding3 remains RESOLVED.

This addendum supersedes the earlier open findings for the checked artifact. Parent-provided axe results and broader tests were not independently repeated here. The earlier interaction batch was against the prior local candidate; this final pass intentionally checks only the requested artifact visuals and prior touch targets. No owner approval or full design-reference fidelity is claimed.
