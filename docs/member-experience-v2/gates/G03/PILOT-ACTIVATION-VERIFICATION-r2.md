# G03 pilot activation verification r2

Status: **PASS within this focused public activation scope.** The current publication/configuration event resolves the earlier observed unavailable-homepage finding. Original failure evidence is preserved. Gate completion remains ORCH-owned and depends on the separate final incident verification; this report does not authorize G04 implementation.

Parent explicitly supplied GO after RELEASE verified `rooted-api--cw-kjv-fix-1129` Healthy/latestReady/100% at04:15:07Z, unchanged frontend `g03-homepage-r2-1128`, packaging-only repair source `bf8380a`. Deployment/cloud provenance is attributed to RELEASE; this verifier did not access cloud, DB, authentication, owner sessions or private records. Earlier unchanged stage visual/security/responsive results are reused. No broad security, text-zoom or publishing workflow repetition.

One actual clean anonymous public GET/Chrome pass ran **2026-11-30T04:17:15.138Z–04:17:18.301Z**. These are actual machine timestamps; the HTTP response independently returned `Date: Mon, 30 Nov 2026 04:17:16 GMT`. Public endpoint `https://rooted-together.com/api/v1/public/churches/victory-bc/member-v2/homepage` returned200 and `Cache-Control: no-store`:

- `published=true`, `publicationVersion=2`, `configurationVersion=2`, `publishedAt=2026-11-28T23:57:30.773Z` and homepage module=true.
- Non-null public appearance: Editorial template/typeface, welcome heading `A faithful next step, every day.`, empty welcome body and orderedModules.
- Canonical Victory Baptist Church, victory-bc, America/New_York. Current theme revision `94e99470-b27d-446b-9124-22b7cbe6e2d1`, all eleven tokens, mode and logo URL match the actual canonical public theme GET200.
- Every future module and every game availability flag remains false; inspected page links expose no future module destination. Existing canonical study reader remains independently available.
- Safe public DTO retains no private author/reviewer/publisher IDs, email, permissions/capabilities, bundle/review identities or desired/base-brand records. Publication version/time and canonical theme revision are safe metadata, not personal identifiers.

The user reports real normal sign-in, enabling the homepage, saving, exact-preview review, confirming review and publishing. This verifier did not witness or reproduce the human action. Public observation establishes the now-active version2 and current appearance; publication-head integrity/private metadata provenance remains RELEASE-owned. The older public `published=false/version0/appearance=null` evidence remains an accurate historical observation and is not rewritten or attributed to user failure.

Actual installed Chrome used a fresh anonymous context, service workers disabled, all non-GET and foreign-origin browser requests blocked, with media resource types/audio/video endpoint and file patterns blocked before delivery. No media request was attempted during this pass (blocked count0); no media/provider GET or playback occurred. Public church page returned200, title **Victory Baptist Church · Studies**. At each width1440/390/320 (height900), measured document scrollWidth equals viewport width, exactly one header and footer, canonical name present in both, real processed red V logo loaded (naturalWidth720).

Direct `view_image` inspection of all three full-page captures confirms the published homepage, canonical branding, welcome heading, green primary actions, current latest study and previous-study cards. Primary Begin/Listen and Read/Read & listen actions are visible and readable; narrow layouts wrap into separate rows without observed clipping or overlap. These are actual production screenshots, not synthetic preview or fallback captures:

- `production/pilot-activation-r2-home-1440.png`
- `production/pilot-activation-r2-home-390.png`
- `production/pilot-activation-r2-home-320.png`

All visible study actions retain canonical `/c/victory-bc/studies/<publication>` links. One bounded actual GET of the primary existing reader `/c/victory-bc/studies/3c603fee-6f0f-47e8-973d-5fdfea6b981f` returned200; SSR contains an audio source and preload=none. Playback and media/provider GET **NOT RUN**.

Evidence: `production/pilot-activation-r2-public-home.json` (safe actual DTO), `pilot-activation-r2-results.json` (timestamps, cache headers, canonical comparison, viewport measurements, links, reader result and direct image-inspection disposition), `pilot-activation-r2-verify.mjs` (executed anonymous read-only browser script), and the three screenshots above. Command: `node docs/member-experience-v2/gates/G03/production/pilot-activation-r2-verify.mjs`, exit0, PASS; then direct `view_image` on each capture. No focused repair/retry was needed.

Only this report and `production/pilot-activation-r2-*` were written. No application source, ledger, commit, auth/session, DB, publication/review, cloud or media mutation. No remaining observed blocker within this assigned activation check; downstream worker/CoWriter incident checks and final gate disposition remain with their assigned owners.
