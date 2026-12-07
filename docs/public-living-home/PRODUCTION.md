# Public homepage production release

Released December 1, 2026. Azure reported the frontend Healthy and Running with 100% traffic at 21:32 UTC. The production API continued serving revision `rooted-api--v2-g04-reader-fix-1201`.

| Release detail | Value |
| --- | --- |
| Source baseline | `72ba57fa23947e96ef7112627778eb093539dca3` |
| Frontend image tag | `rooted-frontend:public-living-20261201-1` |
| Registry digest | `sha256:5d7508e1b79e497ac9d674a67cd561603af08a7d33d840ac5200d77ccf571f1e` |
| Azure frontend revision | `rooted-frontend-centralus--public-living-1201` |
| Previous frontend revision | `rooted-frontend-centralus--v2-g04-reader-fix-1201` |
| Recovery image digest | `sha256:564d4bfb8a2173eb81defa208784ed10ae5eb0c2e2403b6808b3a8ccb06208f4` |

The release build used an isolated export of the live source baseline with only the public homepage, Why Rooted link, metadata, and Three.js dependency changes applied. The Linux amd64 Docker build and loopback browser smoke passed before the same image was promoted by digest to Azure Container Apps.

Live verification confirmed the new hero and five selectable pillars, reduced-motion fallback, canonical metadata, public navigation, sign-in options, church discovery entry, and the existing pilot study reader. Chrome reported no console errors on the homepage. A 390 px touch-emulated browser also verified the hero, pillar selection, church discovery navigation, and horizontal fit. The unauthenticated session endpoint returned its expected HTTP 401.

Repeat the live check with `node docs/public-living-home/release-check.mjs`. The prior digest is retained for an image-only frontend rollback through the established Azure release process.
