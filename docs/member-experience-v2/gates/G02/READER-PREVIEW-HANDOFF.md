# G02 reader preview repair handoff

Scope: FINAL-BASELINE-REPAIR-TASK.md, STUDY-UX final focused repair. Base commit: `7bb89b8`; changes are uncommitted for ORCH integration. No contract revision introduced.

Changed source: `frontend/components/content-editor-with-preview.tsx`. Removed only the unconditional `compact` prop at the sole `MemberPhonePreview` caller. All remaining props are preserved. The existing default now renders the phone's `DraftStudyPreview` iframe and shared `MemberStudyReader`, matching the full preview's canonical reader path.

Reviewed `member-phone-preview.tsx`, `draft-study-preview.tsx`, and `MemberStudyReader` preview guards before editing. The iframe passes both `preview` and `draftPreview`; completion storage reads and completion controls are suppressed, back navigation is prevented, community actions are excluded, and the public audio URL is omitted. No guard changes, writes, events, providers, publication, or real-record operations were introduced.

Read the role packet, frontend AGENTS.md, and installed Next 16.4.6 `use-client.md` guidance. Focused validation passed: `node node_modules/eslint/bin/eslint.js frontend/components/content-editor-with-preview.tsx` (exit 0); `git diff --check -- frontend/components/content-editor-with-preview.tsx` (exit 0). Source diff is exactly one removed prop.

Phone/full browser parity is not run by this role. ORCH owns the final two-case browser batch and exact frontend image rebuild. Existing test assertions remain unchanged. Remaining acceptance evidence: final phone/full canonical reader parity browser result. No new design or member feature activated.
