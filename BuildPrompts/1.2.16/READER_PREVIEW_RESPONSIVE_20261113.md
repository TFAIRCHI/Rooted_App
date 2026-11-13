# Reader previews and responsive typography

Both draft previews now render the existing published `MemberStudyReader` component, including the same Scripture, study sections, attached image, quiz and matching components. Each preview uses a same-origin frame with the application styles so its viewport activates the same responsive rules as a reader's device. Draft text and current saved metadata update together. Draft previews are labeled and omit publication/community mutations.

The public church landing and reader now wrap oversized titles, navigation, controls and cards; remove teaser text truncation; use scalable reading and control typography; and avoid fixed minimum widths that overflow at enlarged text sizes. Browser text scaling remains enabled. Section navigation and observation are scoped to the preview frame rather than the workspace document.

## Verification

- Frontend typecheck, lint and all 61 component tests passed.
- Three isolated Playwright journeys passed, covering the church landing, an actually published local fixture, both preview surfaces, and immediate updates from unsaved draft edits.
- Layout checks covered 320, 390, 768 and 1440 pixel viewports at 16, 24 and 32 pixel root text sizes (100%, 150%, 200%). The published landing/reader and shared preview reader had no horizontal overflow or clipped target text under those checks.
- Screenshots inspected: `frontend/test-results/published-reader-large-text.png`, `reader-phone-preview.png`, and `reader-full-preview.png`. These are local fixture evidence, not screenshots of a signed-in production session.
- The production frontend image build passed. No database or worker change was needed.

## Release

Source: `5108fa4`. Frontend tag: `reader-responsive-20261113-1`. Digest: `sha256:77d97f8c96e8bb1ed48bcee14c56c2d125c2e33183dcc92c62caa09cf9fba11b`.

Revision: `rooted-frontend-centralus--reader1-111326`. Previous accepted rollback target: `rooted-frontend-centralus--visual1-111326`.
