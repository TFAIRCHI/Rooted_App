# G03 discovery revision 2 — HOME-UX

Status: read-only source research complete; G03 implementation, acceptance and deployment NOT RUN. G02 remains incomplete. Authority: `RESEARCH-r2.md`, `agents/HOME-UX.md`, requirements G03.A01–A04/U01, `contracts/foundation-v1.md`. No app, schema, cloud, provider or database changes.

## Approved reference and limits

Retain original `design/manifests/G01.1.json`, approved base b272c0ca4b357ce4db4753b668e7a26544e83600 and accepted protected-preview digests. `design/APPROVAL-G01.1-MOBILE.md` records retained G01.1 plus mobile repair at 3d09d185f18201cef8b0f7f0021b0daa3b0249e3 / frontendg011-mobile-1127. G01.2 remains rejected; do not transplant its layout. Gallery strings saying “Not approved” and API preview progress are historical UI text, not the approval authority. No additional routine design approval is needed for faithful retained G01.1 implementation; material access/privacy/release decisions remain separate.

## Existing surfaces and reusable boundaries

| Evidence | Reuse / implication |
| --- | --- |
| `frontend/app/c/[slug]/page.tsx`, `MemberHome` | Existing tenant member entry; sorts real publications by publishedAt descending, latest primary, links to canonical study IDs, supports `?all=1#previous-studies`, empty/service-unavailable states. Keep route and old links. `dateLabel` hardcodes America/New_York; obtain authoritative church timezone through a reviewed safe projection before replacing it. |
| `frontend/lib/member-server.ts`, `memberFetch` / `publishedResource` | Server forwards cookies to API, fetches with no-store, resolves session tenant by slug, always reads public study/theme endpoints. Preserve auth-aware API boundary; no browser-supplied church UUID authority. Home/layout currently duplicate session/theme reads; optional request-scoped reuse must retain cookie/slug separation. |
| `frontend/app/c/[slug]/layout.tsx`, `MemberSlugLayout` | Authenticated tenant theme first, otherwise public theme; converts token names to CSS variables. Existing banner/header may duplicate logo. Coordinate any shared shell replacement with reader owner. |
| `frontend/components/member-navigation.tsx`, `MemberNavigation` | Existing home/studies, contributor workspace escalation, sign-out and recovery clearing. Contributor workspace shown only for matching tenant contributorAccess/workspace:read; member session uses contributorSignIn. New nav must retain these routes/auth transitions. |
| `frontend/app/c/[slug]/studies/[id]/page.tsx`, `MemberStudyReader` | Canonical reader, audio/image/public actions and local explicit completion. Reuse links/renderer; G03 does not replace reading/scoring/privacy semantics. `completionKey` is church+publication scoped; opening a study is not completion or enrollment. |
| `frontend/components/church-brand.tsx`, `ChurchLogo` / `ChurchBrand` | Existing failed-logo fallback and long church-name shell reuse candidate. Current member shell uses raw img without onError; reuse fallback behavior rather than assume assets exist. |
| `backend/src/api/core-routes.ts`, `publicRead`; `backend/src/auth/study-reader.ts`, `studyReader` | Public study reads resolve actual membership where valid, otherwise `public_church` visitor eligibility; query publishedStudies in tenant context. Keep canonical authorization; module flags cannot grant membership/public access. |
| `frontend/app/page.tsx`, public marketing components | Platform marketing homepage is separate from `/c/[slug]`; do not replace it with pilot church home. |

Development-only `preview=figma` examples in home/reader are guarded by NODE_ENV=development; they must never feed production latest-study selection or acceptance fixtures.

## Approved gallery compared with production

`frontend/components/design-preview/gallery.tsx` owns `Theme`, `initialThemes`, `ChurchHeader`, `HomeScene`, `AdminScene` and `DesignGallery`. `HomeScene` already serves member gallery and live builder draft preview. Its church identity, welcome, latest study priority, responsive shell, template/typeface selection and module-card appearance are visual reuse points. Keep the protected gallery immutable as reference; prefer a dedicated production renderer with typed safe props shared by production home and authorized admin draft preview, rather than importing the entire simulation.

The gallery is not a deployable configuration implementation:

- `Theme` mixes church name, primary, welcome, template, games/community, logo data URL and typeface. Fixtures include synthetic studies, weekday journey, Scripture and all game links. Replace each with approved published inputs or omit the unavailable affordance.
- `ChurchHeader` unconditionally offers My Growth/profile; `HomeScene` unconditionally offers family guide and memory practice. Gate each destination by effective server availability plus actual implemented route/content; games/community booleans alone are insufficient. Do not surface dead buttons for future gates.
- `AdminScene` draft/prior/theme publication is React state; tenant keyed remount and theme map are demonstration isolation only. Publish trims name/checks contrast; restore is one in-memory prior object. They are not immutable history, reviewed revision approval or server authority.
- `upload` validates MIME/2 MB then FileReader data URL; existing real logo pipeline validates/processes/stores tenant assets. Do not persist gallery base64 through foundation DTOs.
- Preview nav callbacks show messages or switch studio tabs. Production preview must use the same home renderer with explicit preview navigation policy and no accidental writes.

## Configuration, cache and metadata constraints

`backend/contracts/member-v2.ts` `memberV2ConfigurationSchema` is strict schemaVersion 1 + required module/game booleans only. It has no welcome/template/typeface/name/theme/asset fields. Extending it silently would invalidate canonical hashes, existing strict readers and foundation-v1. Preserve church timezone/theme as existing authorities; establish an explicitly versioned homepage appearance contract or approved companion contract before builder persistence.

`backend/src/modules/member-v2-configuration.ts` provides disabled defaults, capability-guarded draft reads/saves, exact ETag and effective availability. Deployment enables only literal ROOTED_MEMBER_V2_ENABLED=true (`backend/src/infrastructure/config.ts`). Availability requires global true, valid approved published snapshot, positive version and explicit implemented registries; games also require games module. Drafts never activate. G02 has no published reader/API/consumer. `backend/migrations/049_member_v2_foundation.sql` explicitly CHECKs published_revision_id IS NULL. G03 publish/restore cannot be implemented by passing a draft as published or deleting that constraint inside a homepage task.

Existing theme routes (`backend/src/api/theme-routes.ts`) use theme:manage/settings:manage and authenticate+CSRF; theme POST immediately creates/activates a revision, whereas preview only validates and returns tokens. Existing ThemeSettings Save is active-theme mutation, not V2 draft/publication. Reuse processLogo/activeTheme/assets and palette/token helpers, but require explicit contract for coordinating appearance/module publication. Current `checkTokens` accepts allowed keys and count; gallery's single white-foreground contrast check does not prove all production surface/focus/text combinations accessible.

Cache evidence: frontend API/member fetch use no-store; member routes force-dynamic; backend `app.ts` onSend sets Cache-Control no-store globally. Public logo route also sets public,max-age=300 against an unversioned slug URL. Determine final delivered logo header behavior with one targeted future HTTP check before choosing versioned URLs/invalidation; source alone cannot establish effective intermediate caching. No new shared cross-tenant cache is justified. Published snapshot version and theme asset/revision should be explicit cache identity if caching is later introduced; draft previews private/no-store.

Both church home and reader currently export generic Rooted noindex metadata. `frontend/lib/public-metadata.ts` describes platform marketing/canonical Rooted assets; do not reuse those descriptions/share image as verified church identity. G03.A01 needs tenant-aware title/description and approved fallback policy while preserving private noindex boundaries; do not infer consent to index church/member routes.

## Proposed ownership packet after G02 completion

These are recommendations, not assigned implementation permission. ORCH must issue exact file ownership in the next immutable task revision.

| Owner | Proposed exact boundary |
| --- | --- |
| HOME-UX | `frontend/app/c/[slug]/page.tsx`, `frontend/components/member-navigation.tsx`; new `frontend/components/member-home.tsx` + dedicated CSS; home-focused regression fixtures. Preserve archive query/anchors and reader URLs. |
| Shared shell / DESIGN-SYSTEM, single owner | `frontend/app/c/[slug]/layout.tsx`, `frontend/components/church-brand.tsx`, shared home theme tokens and responsive primitives. Coordinate reader impact; avoid blanket member-study.css/global stylesheet ownership. |
| ADMIN-UX | New homepage builder component and one explicitly selected settings route; existing `frontend/components/settings-view.tsx`, `settings-church.tsx`, `frontend/app/settings/[section]/page.tsx` only if selected. Current sections allow members/church/reading/integrations; adding a homepage route needs workspace/navigation wiring assigned together. Preserve `/theme?church=...` and current settings permissions. |
| DATA / SECURITY | Versioned appearance contract, safe generated DTO allowlist, publication/history/restore semantics, tenant RLS and permission lifecycle. Own `backend/contracts/member-v2.ts`, `backend/src/modules/member-v2-configuration.ts` and any future separately reviewed migration; HOME-UX does not edit these. |
| API owner | New tenant-scoped draft/preview/history/publish/restore and safe public availability readers; reuse `backend/src/api/tenant-boundary.ts`, CSRF/MFA/contributor checks, `idempotentCommand` and exact If-Match. Do not retrofit broad core/theme permissions into V2 publication. |
| RELEASE / ORCH | Feature deployment configuration, explicit pilot selection/implemented registry, protected preview, staging-equivalent approval and recovery/promotion. |

`frontend/lib/member-server.ts`, `frontend/lib/api.ts`, `contracts.mjs`/generated contracts are shared integration files: assign a single integration owner and reviewed DTOs before edits. Do not expose member-v2-private.ts or private records. No existing production homepage config builder component was found; AdminScene is the sole homepage builder reference.

## Concrete blockers and owner decision follow-ups

1. Dependency: G02 incomplete; foundation-v1 disabled candidate and G03 TASK.md require G02 COMPLETE. D010 staging equivalent remains release-owner decision. Research is allowed; dependent code/deployment is blocked.
2. D006 capability lifecycle: onboarding contributor currently includes theme:manage/settings:manage plus approval/publication powers (`backend/src/api/onboarding-routes.ts` roleCapabilities). Do not infer member-v2:configure/publish from those. SECURITY/permissions owner must settle explicit grants and reviewed revision/hash/current publisher authority before real builder publication.
3. Configuration publication approval semantics are explicitly unresolved in foundation-v1. Owner must decide exact approve/publish/restore behavior and whether existing church identity/theme changes participate atomically or remain separately active. Recommend restored state becomes a new reviewed revision, preserving immutable history and the same authority checks; this is a proposal, not approved behavior.
4. G03 appearance data has no current versioned contract/storage. DATA/ORCH must choose contract extension or companion model and selected template/typeface allowlists. Gallery labels are proposals, not arbitrary CSS or HTML fields.
5. D004 consent/eligibility/retention and dependent feature contracts remain activation blockers for private growth/community/profile/helper entry points. G03 home should omit unavailable modules; no game specification was consulted and no dependent mechanics are assigned here.
6. Pilot/brand boundary needs a verified asset/name source or explicit text-only fallback; `initialThemes.victory` explicitly labels proposed brand styling, not verified church assets. Use existing authoritative church theme/name; do not synthesize logos, service times, stats or events. Owner/ORCH must supply pilot identity binding before activation; other tenants retain existing home unless explicitly enabled.

ORCH should append numbered DECISIONS entries for newly selected appearance/publication/pilot policies; this research does not mutate the control ledger or resolve owner decisions.

## Future bounded evidence packet

G03.A01: retained G01.1/mobile comparison at 1440/768/390/320, long name/welcome, missing/broken logo, enlarged text/reflow, latest real study, tenant metadata and empty/503 states. G03.A02: strict safe DTOs, stale/missing If-Match, replay/conflict, unauthorized/other-tenant draft/history/publish/restore, draft never live, restore new revision, shared renderer preview. G03.A03: two synthetic tenants with distinct themes/config, inactive modules absent, canonical study/auth links preserved, no fixture content in public mode. G03.A04/U01: targeted unit/contract batch and one integration/browser pass after contracts settle; required preflight and post-deploy smoke owned by release packet. No broad tests or browser/live probes run for this research; no acceptance/deployment claimed.
