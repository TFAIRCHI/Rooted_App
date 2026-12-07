# Public product showcase

**100% complete and live.** The existing Home, Why Rooted, and How it works routes form the public journey. See the [production release record](PRODUCTION.md).

## Product demonstration capability registry

The reference is `72ba57fa23947e96ef7112627778eb093539dca3`, the application source baseline recorded in the [December 1 production release](../public-living-home/PRODUCTION.md). The working tree has independent application changes. Captures run the released baseline with its actual frontend, authentication, API, PostgreSQL and workers, using the isolated browser stack. Its controlled clock and deterministic Co-Writer provider fixture keep the workflow reproducible. All names, membership, teaching and delivery dates are fixture data. No authenticated production access was used.

| Perspective and role | Route and implementation | Runtime verification and demonstration | Limits |
| --- | --- | --- | --- |
| Church Leadership · church administrator and group leader | `/people`, `PeopleWorkspace`, people/group API | Created the fixture groups, assigned a group leader, and reloaded to confirm persistence. The signed-in group leader saw their own group and had scoped directory access. Captured the administrator’s listing and Members & leaders. | Directory scope and edit rights depend on permissions. |
| Member Experience · signed-in reader | `/c/grace` and `/c/grace/studies/[id]`, `MemberStudyReader` | Followed Begin this study from the church library into the exact revision released by the fixture worker. Verified the rendered KJV passage and reflection and captured the mobile reader. | Shows the general reading experience. The pilot homepage and reader treatment are tenant-gated. |
| AI Study Co-Writer · contributor | `/studies`, `GuidedStudyCowriter`, `study-workflows` | Ran a conversation grounded in John 6:68, checked source-review requirements, confirmed the plan, and verified that the first saved revision was private and unpublished. Captured the actual dialog states. | Uses the app’s deterministic provider fixture for this example. Pastoral review and publication are separate. |
| Ministry Automation · administrator with publishing rights | `/calendar` and `/studies?stage=publish`, `Studies` and `ContentEditor` | Opened a calendar entry, followed Manage delivery, scheduled an approved study, confirmed the scheduled state, and advanced the fixture clock past the due time. The worker published the study and the member flow opened that exact publication. | Demonstrates scheduled web publication. SMS, email and provider delivery were outside this run. |

The [workspace release records](../../deploy/azure/ux-flow-release-20261123.md) document prior rollout and workflow acceptance. The [pilot record](../member-experience-v2/gates/G04/PILOT-ADMIN-REVIEW.md) limits enhanced member features to the pilot. Games, ranking, Scripture memorization, broad analytics, live AI output, audio, notification delivery, recurring schedules, and private group distribution are outside the verified showcase. Group creation and approval were exercised locally to produce the captured states and remain outside the public controls.

## Direction and implementation

Move the Initiative 1 root experience to Why Rooted and retain the tree on Home. Give the root scene the same dark botanical field and let the selected root illuminate the church value in the adjacent panel. Keep the Power of Four research context and a direct link to the source page.

The tour uses 11 guided steps and 19 read-only WebP captures. Eight are alternate captures of the same states at a 390 px product viewport. At narrow widths the browser selects the compact capture, which brings the controls and labels into view at a legible scale. A full-size capture link is available on every step.

The captured workspace components depend on real tenant permissions and endpoints, so the tour displays their recorded states. All step and perspective changes are local UI state. The tour produces zero API requests. Its only assets are page code and static captures, with no session, protected-route, AI, publication or delivery dependencies.

The public tree remains on Home. Why Rooted reuses its geometry, materials, lighting, hit testing, reduced-motion stills, and renderer lifecycle. Three.js models frame the full desktop workspace captures and the member phone. The Co-Writer dialog and publishing details use close-up captures. The device stage draws on demand and disposes resources when visitors switch devices or leave the tour. Reduced motion, data saver, unavailable WebGL, and context loss use the styled HTML composition and existing pillar posters. With JavaScript disabled the pillars and all workflow descriptions and capture links remain readable.

## Reproduction

1. Run the released source baseline named above with its `backend/scripts/e2e-stack.mjs` on port 3002, using the existing isolated PostgreSQL setup. Use a fresh disposable fixture for the capture run.
2. From this checkout, run `node --import tsx docs/public-product-showcase/capture.mjs`. It verifies fixture authentication, drives the real workflows, and writes desktop and responsive captures under `frontend/public/product-showcase`.
3. Build this checkout with `ROOTED_PUBLIC_ORIGIN=https://rooted-together.com` and `BACKEND_URL=http://127.0.0.1:4102`. Start its production frontend on port 3000 and run `node docs/public-product-showcase/validate.mjs`.

## Screenshot evidence

| Experience | Desktop | Tablet | Mobile |
| --- | --- | --- | --- |
| Why Rooted | [Connection](evidence/why-rooted-desktop-connection.jpg) · [Spiritual Transformation](evidence/why-rooted-desktop-transformation.jpg) | [Spiritual Transformation](evidence/why-rooted-tablet-transformation.jpg) | [Spiritual Transformation](evidence/why-rooted-mobile-transformation.jpg) |
| Church Leadership | [Groups](evidence/how-it-works-desktop-leadership.jpg) · [Members & leaders](evidence/how-it-works-desktop-leadership-detail.jpg) | [Groups](evidence/how-it-works-tablet-leadership.jpg) | [Group close-up](evidence/how-it-works-mobile-leadership.jpg) |
| Member Experience | [Latest study](evidence/how-it-works-desktop-member.jpg) · [Scripture](evidence/how-it-works-desktop-member-detail.jpg) | [Latest study](evidence/how-it-works-tablet-member.jpg) | [Latest study](evidence/how-it-works-mobile-member.jpg) |
| AI Study Co-Writer | [Source notes](evidence/how-it-works-desktop-cowriter.jpg) · [Plan review](evidence/how-it-works-desktop-cowriter-detail.jpg) | [Source notes](evidence/how-it-works-tablet-cowriter.jpg) | [Source notes](evidence/how-it-works-mobile-cowriter.jpg) |
| Ministry Automation | [Calendar](evidence/how-it-works-desktop-publishing.jpg) · [Schedule approval](evidence/how-it-works-desktop-publishing-detail.jpg) | [Calendar](evidence/how-it-works-tablet-publishing.jpg) | [Selected delivery](evidence/how-it-works-mobile-publishing.jpg) |

## Validation and performance

- Both workspace builds, repository lint, payload contract and TypeScript checks, and 70 frontend unit tests passed.
- The full capture run passed against the released application baseline. It exercised scoped group access, study drafting, approval, scheduling, worker publication, and member reading. Church discovery separately opened the populated fixture church as an anonymous visitor.
- Three focused Playwright navigation tests passed. The [production-build browser report](evidence/validation.json) covers 20 rendered screenshots, all five pillars, all 11 tour steps, compact capture selection, keyboard and touch controls, WCAG 2.2 AA axe scans, 320 px width, canonical metadata, the sample and sign-in pathways, reduced motion, blocked and lost WebGL, and disabled JavaScript. Both marketing experiences recorded zero API requests and zero unexpected console errors.
- The screenshot review led to a shorter tour intro, compact captures for readable mobile controls, and removal of the Home tree image prefetch from these two routes.
- On a cold Chrome session, the desktop Why Rooted view transferred about 296 KiB of compressed JavaScript and 45 KiB of WebP. The desktop tour transferred about 298 KiB of JavaScript and 56 KiB for its first capture. At 390 px, the tour transferred about 141 KiB of JavaScript and 8 KiB for the opening capture. Measurements include viewport-triggered Three.js and automatic navigation prefetch. The browser report records the subsequent tour navigation with a warm cache. Later captures load as visitors select steps. Device rendering recorded zero draw calls once the selected frame settled.
- Browser testing used desktop Chrome with software WebGL and emulated tablet and mobile viewports. Physical-device GPU, battery, live AI provider behavior, and authenticated production writes were outside this run.
