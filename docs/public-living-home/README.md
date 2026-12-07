# Living hero and Five Pillars

**100% complete.** The homepage is live at [rooted-together.com](https://rooted-together.com). See the [production release record](PRODUCTION.md).

The [Initiative 2 implementation](../public-product-showcase/README.md) moves the Five Pillars to Why Rooted in this checkout. This record and its browser script describe the original Initiative 1 release.

## Discovery and plan

The public homepage is prerendered through the Next.js App Router. The marketing frame already provides sticky navigation, mobile disclosure, authentication and setup links, and the shared footer. The local and live homepage both began with the Sunday-to-phone illustration. The live baseline returned HTTP 200 with 5.0 kB compressed HTML and 160 kB encoded JavaScript at a 1440 × 1000 viewport in Chrome.

Use the existing ivory, evergreen and Georgia typography. Give the tree the visual weight of a botanical plate with a shaped canopy and exposed roots, then shift the composition into a darker field for a close study of the same roots. Amber marks the currently selected pillar. Keep calls to action and pillar copy in HTML.

1. Implement the hero and a deterministic tree model in `frontend/components/public/living-home/`. Review the rendered tree before integrating the pillars.
2. Add the pillar selector, editorial copy, and root picking. Integrate with the existing public home, metadata, and Why Rooted pathway.
3. Check production build, route links, interaction, accessibility, fallback, and screenshots. Store evidence in this directory.

Use native Three.js and its types. One lazily initialized renderer can move between two scene slots and reuse the tree, materials, and camera. Scope styles to the homepage. Capture stills from the authored scene for consistent fallbacks.

## Implementation

- The homepage uses the established marketing frame and exposes the setup, platform tour, and church discovery pathways immediately. Why Rooted links to the Five Pillars section, and Spiritual Transformation links to the existing qualified Power of Four research.
- `botany.ts` authors the trunk and bough silhouettes, branching root curves, tapered bark surfaces, and individual leaf geometry. It builds desktop and touch-friendly densities from deterministic seeds. The model and raster stills are original to this implementation. Three.js is the only new runtime dependency and uses the MIT license.
- `scene.ts` owns the shared renderer, camera, lighting, foliage wind, root light and hit testing. `living-experience.tsx` controls eligibility, idle loading, viewport attachment, frame scheduling, and disposal. These scene and lifecycle boundaries can be reused for a future product walkthrough.
- `home.tsx` and `pillars.tsx` prerender the copy and calls to action. The five numbered root markers correspond to native button tabs. CSS keeps the editorial panel at a stable height as selections change. It presents every pillar as a readable section when JavaScript is disabled.
- The renderer yields to the matching transparent WebP still for reduced motion, data saver, low-memory devices, and WebGL failure. Hero stills have two responsive sizes. A static roots image follows the selection when the canvas is unavailable.

## Performance budget

Keep the Three.js module out of the initial HTML and limit deferred encoded JavaScript to 300 kB. Target no more than 180 kB for the hero still and 90 kB for a roots still. Limit rendering to one context, 30 frames per second, at most 1.5 device pixel ratio, and visible scenes only. Validate sizes with the production server.

| Measure | Live baseline | Local production build |
| --- | ---: | ---: |
| Encoded HTML | 5.0 kB | 6.4 kB |
| Initial encoded JavaScript | 159.6 kB | 163.7 kB |
| Deferred scene JavaScript | — | 137.6 kB |
| Hero still | — | 86.3 kB small, 175.8 kB full |
| Selected roots still | — | 45.8–45.9 kB each |

The live baseline and local build used different network paths, so their timings cannot establish a production speed comparison. The desktop and simplified hero contain about 168,000 and 116,000 triangles respectively, with up to ten draw calls per view. The roots use about 33,000 and 26,000 triangles respectively, with seven draw calls. The renderer runs only in view, settles after the root light finishes, and retains one context for both views. When both views are visible, the more visible stage gets the canvas and the other shows its still.

## Validation and evidence

The production build, TypeScript checks, frontend lint, and all 70 frontend unit tests passed. The [browser validation](evidence/validation.json) covers all five selections at three viewport sizes, desktop root picking, keyboard tab navigation, mobile touch, 320 px overflow, axe on desktop and mobile, canonical metadata, reduced motion, blocked and lost WebGL, low memory, disabled JavaScript, offscreen rendering, and console errors. Public route checks used the existing local fixture stack for sign-in options and a seeded church discovery journey.

| Viewport | Hero | Five Pillars |
| --- | --- | --- |
| Desktop 1440 × 1000 | [Hero](evidence/desktop-hero.jpg) | [Pillars](evidence/desktop-pillars.jpg) |
| Tablet 820 × 1180 | [Hero](evidence/tablet-hero.jpg) | [Pillars](evidence/tablet-pillars.jpg) |
| Mobile 390 × 844 | [Hero](evidence/mobile-hero.jpg) | [Pillars](evidence/mobile-pillars.jpg) |

Screenshots were visually reviewed. Pillar captures crop to the complete section. Browser checks used Chrome with software WebGL and emulated touch. Physical-device GPU, battery, and production performance measurements are outside the recorded validation.

Run `node docs/public-living-home/validate.mjs http://127.0.0.1:3017` from the repository root to regenerate evidence. The script expects a production frontend built with `ROOTED_PUBLIC_ORIGIN=https://rooted-together.com` and the existing isolated browser fixture API configured for public route checks. The fixture stack is provided by `backend/scripts/e2e-stack.mjs`.
