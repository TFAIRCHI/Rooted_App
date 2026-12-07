# G03 pilot activation verification

Status: **FAIL — actual public pilot activation is not verified.** G03 must remain incomplete pending diagnosis. This is a public observation, not a finding that the user failed to perform the reported steps.

The user reports successful normal sign-in, enabling the homepage, saving, reviewing the exact preview, confirming review and publishing. This verifier did not witness that human action, inspect authentication/session data, impersonate an administrator or create a review/publication. Own VISUAL-QA role, homepage-v1, PILOT-ADMIN-REVIEW, final PRODUCTION-RELEASE and final tag5 VISUAL-REVIEW evidence were read. Earlier stage responsive/security/release evidence is reused; no broad rerun.

Actual anonymous GET `https://rooted-together.com/api/v1/public/churches/victory-bc/member-v2/homepage` at 2026-11-28T23:50:51–53Z failed the expected published=true assertion. Initial failure is retained in `production/pilot-activation-attempt1.json`. The focused diagnostic at 23:51:26–27Z retained the safe actual DTO in `production/pilot-activation-public-home.json` and `pilot-activation-results.json`: HTTP200, Cache-Control matched no-store, canonical Victory Baptist Church/victory-bc/America/New_York, but **published=false, publicationVersion=0, appearance=null and homepage availability=false**. Every future module/game flag is false. No private author/reviewer/publisher IDs, email, permissions, capabilities, bundle/review fields or desired/base-brand records are present in the DTO. Exact full response headers were not retained; no-store was asserted against the actual response.

Current canonical public theme GET200 matches the DTO mode, all eleven tokens, logo URL and revision `787c225a-e558-44c4-9c64-ad680dbf6a3f`. This is different from the prepublication release theme. The theme endpoint does not expose the church name; the canonical name comes from the homepage DTO. These observations do not establish why the new homepage is unavailable; public fallback alone cannot distinguish missing publication from server rejection/rollout configuration.

Actual installed Chrome, clean anonymous context, visited `/c/victory-bc` (HTTP200). Its title is `Rooted · Published studies`, and the page visibly uses the existing published-studies fallback. It does not render the expected activated homepage or canonical church name in its header/footer. Browser media/audio/video requests and foreign origins were blocked, all non-GET browser requests blocked, service workers disabled. No authenticated browser, cloud write, provider playback or media GET occurred.

Direct `view_image` inspection of all three full-page captures confirms the existing red V church logo, readable fallback hero/study/archive content and generic Rooted header/footer. These are **diagnostic fallback captures**, not accepted G03 active-homepage branding evidence:

- `production/pilot-activation-home-1440.png`
- `production/pilot-activation-home-390.png`
- `production/pilot-activation-home-320.png`

Document scrollWidth equals each viewport width (1440/390/320); no horizontal overflow or visible text/control overlap observed. The latest and two visible archive links remain canonical `/c/victory-bc/studies/<publication>` paths. Actual GET of all three readers returned200, each SSR contains an audio source and preload=none. Playback/media/provider GET **NOT RUN**. No future module destination appeared in the inspected links.

Commands: Node/Playwright `production/pilot-activation-verify.mjs`; after the named activation failure, focused diagnostic capture and `production/pilot-activation-diagnostic.mjs`; direct `view_image` on all three captures. The focused runner stopped at the expected church-name title assertion because the actual page was fallback; the separate diagnostic script completed the assigned screenshot/reader observations without converting the failed activation to a pass. Two additional anonymous PowerShell public DTO/theme GETs confirmed the same safe fallback and canonical theme; no private endpoints were queried.

Only this report and `production/pilot-activation-*` evidence/scripts/screens were written. No source, ledger, commit, auth, session, administrator action, publication, media playback or cloud mutation. Parent owns diagnosis and gate status; no G03 closure or dependent implementation is authorized by these failed observations.
