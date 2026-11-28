# G03 HOME-UX implementation handoff r1

Scope: G03.A01/A03/A04/U01 HOME candidate implementation against frozen homepage-v1, approved G01.1 HomeScene/gallery typography and composition, and actual inline-size mobile repair. This is implementation evidence, not acceptance, release or pilot activation evidence.

## Changed paths

- `frontend/components/member-home-v2.tsx`
- `frontend/components/member-home-v2.module.css`
- `frontend/components/member-church-header.tsx`
- This handoff.

Existing routes/layout/server/auth/generator wiring belongs to ORCH; protected builder belongs to ADMIN. No other source edited, no commit/cloud/production action, no dependency installation.

## Export contract

`MemberHomeV2` is a pure content-only renderer, without main/header/footer landmarks. Props: `home: PublishedHomeResponseV1 | MemberHomePreview`; `studies: readonly MemberHomeStudy[]`; optional `preview`, `showAll`, `state: 'ready'|'loading'|'error'`, `retryHref`. `MemberHomeStudy` is `Pick<Publication,'id'|'payload'|'publishedAt'>`. Public safe type is imported type-only from generated contracts; there is no duplicated runtime schema.

`MemberHomePreview` accepts the actual protected preview DTO structurally: schemaVersion 1, preview true, actual church/theme, and safe public appearance. Extra protected DTO availability fields do not require a fabricated publication/version/date. Preview links become clearly labeled inert spans. No effects, storage, provider, analytics, narration requests or writes.

`MemberChurchHeader` from `member-church-header.tsx`: `{churchName,slug,logoUrl,typeface?:'editorial'|'sansSerif',theme?:PublishedHomeResponseV1['theme'],children?:ReactNode,preview?:boolean}`. Children appear inside the church nav alongside canonical Home/Studies links, so ORCH retains current contributor/sign-out controls. With preview true, wordmark/navigation are inert and labeled Preview, and children are omitted. Existing `ChurchLogo` handles failed image fallback to the visible church wordmark. No platform logo.

`MemberChurchFooter` from `member-home-v2.tsx`: `{churchName,typeface?}`. Small Powered by Rooted Together attribution. Parent must render header/footer once and apply inherited canonical tokens to the shell. `memberHomeThemeStyle(theme)` is exported for applying the same canonical token mapping; renderer/header also apply this helper to their own subtree.

## Actual behavior

Both Editorial/Quiet templates and Editorial/Sans serif typefaces use approved local Lora/Inter assets. Editorial retains the approved neutral landscape hero, church-first wordmark, welcome treatment, prominent latest-study card, quieter supporting card and archive. Quiet removes the landscape as approved. Published appearance supplies actual heading/body; no demo Scripture, study, journey, score or future module content is shipped. The exact approved default heading retains its emphasized second line.

Latest selection sorts real caller publications by publishedAt descending with an ID tie break. Dates use the safe canonical church timezone; invalid dates/timezone are omitted rather than given a fabricated timezone. References, plain-text excerpt and labeled reading-time estimate derive only from actual publication payloads. Existing canonical reader URLs are constructed from encoded slug/publication ID. Listen links open that reader, whose existing audio controls require user play; there is no audio GET or autoplay. Archive preserves all publications through the featured item plus `?all=1#previous-studies`. Empty, loading, disabled and error states are explicit; error recovery uses an actual page URL.

The content and header establish named `member-home` inline-size containers. Desktop/tablet/450px queries therefore respond to actual preview width as well as public viewport layout. Grids use minmax(0,...) and text wraps; there is no scale transform or content clipping. Only decorative landscape art is clipped to its approved rounded shape.

## Checks actually run

- Read `frontend/AGENTS.md` and installed local Next `01-app/01-getting-started/11-css.md` CSS Modules guidance before implementation.
- `npx eslint components/member-home-v2.tsx components/member-church-header.tsx` from frontend: PASS, exit 0.
- Initial `npm run typecheck --workspace frontend`: BLOCKED, exit 1, because ORCH generation had not yet exported new homepage DTOs. Also identified ADMIN stale shared header/footer import names and notified owner. This result does not establish a code typecheck failure after generation.
- After ORCH generated actual DTOs and ADMIN corrected imports, `npm run typecheck --workspace frontend`: PASS, exit 0. This includes the preview-header addition requested by ADMIN.

## Limits / remaining independent checks

No browser screenshots, 1440/768/390/320 rendering, zoom, contrast audit, route/auth integration, backend runtime or deployment checks run by HOME. ORCH/independent QA owns these after generation/integration. The renderer intentionally does not replace existing study-reader/audio behavior or attach a nonexistent audio fragment. G03 availability/pilot authority stays server-owned; a published false DTO shows an unavailable state and never uses draft appearance. No gate completion or activation claimed.
