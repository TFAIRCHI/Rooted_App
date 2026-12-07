# Public product showcase production release

Released December 1, 2026 Eastern time. At 01:07 UTC on December 2, Azure reported the frontend revision Healthy and Running at 100% traffic.

| Release detail | Value |
| --- | --- |
| Application source baseline | `72ba57fa23947e96ef7112627778eb093539dca3` |
| Frontend image tag | `rooted-frontend:public-showcase-20261201-1` |
| Released registry digest | `sha256:0a657c330ee3fcd6f1755b04bd2e4a031de6e1e5ccd4ad97630bd711a05559b9` |
| Azure frontend revision | `rooted-frontend-centralus--public-showcase-1201` |
| Previous frontend revision | `rooted-frontend-centralus--public-living-1201` |
| Recovery image digest | `sha256:5d7508e1b79e497ac9d674a67cd561603af08a7d33d840ac5200d77ccf571f1e` |
| Serving API revision | `rooted-api--v2-g04-reader-fix-1201` |

The Linux amd64 frontend image used an isolated export of the application baseline with the approved public route, component, asset, and Three.js dependency files copied in. The loopback container passed 38 HTTP checks and interactive browser smoke before Azure promotion by digest. Deployment updated the frontend image in the existing Container App.

The [live smoke report](evidence/production.json) records 42 HTTP checks across the public pages, captures, authentication entry, and existing pilot reader. The browser verified the Home tree, all five pillars, all four perspectives and 11 steps, the publishing-to-reader handoff, mobile compact captures, and reduced-motion fallbacks. It recorded zero marketing API requests and zero console errors.

Run `node docs/public-product-showcase/release-check.mjs` to repeat the live checks. The recovery digest identifies the previous tested frontend image for an image-only rollback.
