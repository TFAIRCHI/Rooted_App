# Multimedia release and rollback

The new capability defaults to off. The existing Central US API, worker, PostgreSQL migration job and frontend are sufficient for rollout. The first integrated trial ran in a disposable loopback environment with a dedicated test database and the actual providers.

1. Build and record versioned frontend and backend images from a reviewed source revision. Run the disposable PostgreSQL migration and the multimedia browser scenario. Apply the additive multimedia migrations before deploying the API and worker that expect the new tables. Use the existing privileged migration job and managed image-pull identities.
2. Keep `STUDY_VIDEO_YOUTUBE_ANALYSIS_ENABLED` and `STUDY_VIDEO_PUBLISH_ENABLED` off until commercial and privacy review, real-source validation, and release authorization are recorded. Bind the API-restricted YouTube Data API secret on both apps. Use a separate 32-byte base64 secret if enabling transcript analysis. Configure the Google workload federation settings described in [YouTube link-only analysis](YOUTUBE-LINK-ONLY.md).
3. In an authorized test environment, enable source intake and the applicable analysis and publication flags for the test audience. Verify queue pickup without delaying study and delivery jobs. Check validated playback and review with separate contributor accounts. In production, stage the reviewed images with direct analysis and publication disabled, verify migrations and runtime health, then enable a cleared pilot and verify actual registration, analysis and publication.
4. Keep one multimedia job running at a time per tenant on the worker's dedicated multimedia loop. Defaults are eight sources per scope, eight total analysis submissions and 40 metadata requests per tenant per day, 16 pending jobs, and a three-hour video metadata ceiling. Direct analysis has a three-per-day limit and a 45-minute maximum. Transcripts are limited to 150 KB, 4,000 cues and 18 model requests. Review operational counts before increasing limits.
5. Use existing Azure application logs and the `study_video_jobs` operational ledger. Track counts and latency by `kind` and `state`, provider error `code`, `attempts`, and input/output token totals. The audit log records registration, role changes, reuse, contributor clip review, and existing approval/publication. Do not inspect transcript ciphertext in routine diagnostics. Rooted records no YouTube viewing activity. Browser player errors show a local fallback.

## Retention and recovery

- The queue stores encrypted transcript data for a maximum of 24 hours. Successful and cancelled jobs erase it immediately. An eligible manual retry can reuse an unexpired original job. A cancelled job requires reattaching the transcript.
- Direct audiovisual analysis lasts seven days. Authorized transcript analysis lasts 21 days. The worker tries to refresh study metadata after seven days and clears stale API fields after 14 days. Job records age out after 90 days. Immutable study revisions retain the reviewed editorial range and fields. Full-duration metadata, source channel/title, contributor transcript evidence, and provider responses are held outside public revisions.
- The existing subject erasure workflow cancels the subject's active video jobs, clears retained caption ciphertext, and removes the subject's private source metadata and analysis. Previously incorporated church-owned sources and immutable study revisions retain their existing review and retention treatment.
- Disable `STUDY_VIDEO_YOUTUBE_ANALYSIS_ENABLED` to stop link analysis, or disable `STUDY_VIDEO_ENABLED` to stop multimedia intake. Disable `STUDY_VIDEO_PUBLISH_ENABLED` on API and worker to prevent new multimedia publication and hide existing embeds while preserving study sections. If rollback requires an older API/frontend, first confirm how it will handle published video blocks. Leave the additive tables intact during application rollback. Follow the existing Azure runbook for the prior approved images.

[Existing Azure release process](../../deploy/azure/ci-cd-process.md)

## December 2, 2026 release check

The project owner authorized production deployment subject to the release gates, an isolated test environment, and AI processing of the specific test recording. URL-only analysis is required for release. Both saved Azure YouTube Data API keys passed live metadata requests for the approved recording. The current Azure worker passed a text-only Gemini smoke using its system-assigned identity through Google federation. [Validation](VALIDATION.md) · [Cloud preflight](evidence/production-cloud-preflight.json)

The authorized platform owner subsequently approved both uses across all churches. Production API and worker both use `STUDY_VIDEO_PLATFORM_APPROVAL=2026-12-02.1`. URL-only analysis, source registration and member video publication are enabled. Per-recording source permission still applies. [Approval record](PLATFORM-APPROVAL.md)

The production source baseline is `72ba57fa23947e96ef7112627778eb093539dca3` plus the already deployed marketing overlay. The isolated candidate worktree preserves canonical member-experience migrations 049–050 and assigns 051–054 to the multimedia migrations. Do not run production migrations from the shared main workspace.

The latest ready rollback baselines are `rooted-api--v2-g04-reader-fix-1201`, `rooted-worker--cwschema-fix-1130`, and `rooted-frontend-centralus--public-showcase-1201`. Confirm these against Azure just before rollout. The shared working tree contains other pending changes. Identify the reviewed release source and validate its exact registry digests before using a production migration job or creating revisions.

The preflight local Linux/amd64 builds from the shared workspace used tags `rooted-multimedia-backend:20261202-validated` and `rooted-multimedia-frontend:20261202-validated`. Production uses the separate production-derived build below.

The production-derived release candidate is local commit `5bced6b8fe505aa857413284d97a00023e13d02a` on `release/multimedia-20261202`. It passed lint, type checking, a real provider browser scenario without church sign-off, the two image builds, and local packaged PostgreSQL migration 050–054 validation. The registry uses tag `multimedia-20261202-platform-a1` and the following immutable digests.

| Image | Registry digest |
| --- | --- |
| `rooted-backend` | `sha256:d771be5e4cc617bf2a6f2eb89ad5f5d3458977d43c4c54f971d1a5d244d430f5` |
| `rooted-frontend` | `sha256:b36a600202787f03bdd67b62234ef8d6d21886e786ea5353df490fe79858ccf2` |

The disposable upgrade preserved existing rows across 96 tables and a second run made no changes. The backend image verified every packaged checksum. Production execution `rooted-migrate-24xphh9` failed before connecting to the database because an image-only override omitted the job command and environment. The retry `rooted-migrate-v10ctig` used the full existing job template with just its image replaced. Azure reported `Succeeded` and the job logged `Migrations applied`.

The initial production rollout used `multimedia-platform-1202` revisions on API, worker and frontend. API readiness returned 200 with the current schema, live YouTube metadata worked on the deployed containers, and the Azure worker's real Gemini request analyzed the approved sermon and returned three candidates. Public pages and the signed-out session boundary passed after the frontend switch. The full contributor-to-member publication run used the exact release source in the isolated test environment. [Production evidence](evidence/production-deployment.json) · [Release candidate workflow](evidence/release-candidate/youtube-live-workflow.json)

## Conversation follow-up

Release commit `f29073c575265049dbd416c19d08fd0e6423daaf` fixes the repeated role question, the misleading queued task during clarification, and the missing explanation when no clip passed the checks. It also adds a fresh analysis action for an empty result. The database schema stays at migration 054. PostgreSQL regression tests covered the reported sequence and explicit reanalysis. A live browser test confirmed processing status, a selected clip for the same sermon, review and official playback. The deployed API returned 200 for readiness, accepted the one-word role, and returned the empty-result explanation in a synthetic production probe.

Azure reports healthy production revisions `rooted-api--multimedia-conversation-1202`, `rooted-worker--multimedia-conversation-1202`, and `rooted-frontend-centralus--video-chat-1202`. API and frontend serve 100 percent of traffic, with one active worker replica. The public homepage returned 200 and the anonymous session endpoint returned 401. Backend digest `sha256:66489c3f1eb202b94039d90daea6668bbecc3f18858b31fabee3c21e877881c5`. Frontend digest `sha256:92470df8b011521562f7e7ad492026b0294686a20008e319632381c8379a4c2b`.

[Live conversation-fix workflow](evidence/conversation-fix/youtube-live-workflow.json)

## Saved-study editing follow-up

Release commit `0d78cd58f1eb5d9a79c66cb8513cac043e4473ae` routes a dated or contextual edit to the current saved study instead of a planning reply. The proposal uses the current revision, its existing sections and verified passages, and the church teaching profile. Applying it checks the base revision and saves into the same draft. Browser regression, PostgreSQL adoption and a genuine Azure response for a synthetic December 2 draft passed. [Validation](VALIDATION.md)

The rollout uses API revision `rooted-api--study-edit-1202` and frontend revision `rooted-frontend-centralus--study-edit-1202`. API readiness and in-container study-edit checks passed. The API image digest is `sha256:905b1ed521ed5c54266c352b694c88f6799515cdfe8107882d32027b8d9cd579`. The frontend image digest is `sha256:6cfd5797e3ad05a99d4936a257e60dd8b4afad960fff75a98a4369a1d4f84a31`. The worker continues serving the existing asynchronous workloads. Schema remains at migration 054.

## Memory verse follow-up

Release commit `c0d9583aae375735ea0a7594d46de22782b48160` resolves memory verse references against the verified KJV corpus in the draft preview and published reader. Existing saved references populate the card at read time. The worker now requests a reference-only memory verse marker from Co-Writer. Browser tests verified the verse from the reported John 14:27 placeholder in both views. The production API probe returned 200, resolved John 14:27, and confirmed the editorial instruction was absent.

The rollout uses revision suffix `memory-kjv-1202` on the API, worker, and frontend. Backend digest `sha256:c75a2cdccd1cb77889f51e5b2748146ea16c354838451604bf26ede7f9af4275`. Frontend digest `sha256:2b7439ad670d9ef342e61a82317ac1196e76ea3c90109b394f33814509289557`. Schema remains at migration 054.

## Draft preview playback follow-up

Release commit 27f0de688b0199195fda89145e22ab691bd31f32 serves the draft reading preview from a same-origin document. Edge reproduced YouTube error 153 when the blank frame sent no referrer. The preview now sends the site origin with the official embed request. Draft text stays in the authenticated editor and the public preview shell is empty. The player distinguishes owner-disabled embedding or a withdrawn video from a preview loading failure.

The focused preview unit tests and the isolated multimedia browser regression passed. The authorized Edge run used live YouTube metadata, Gemini analysis and Azure study generation, then started the real YouTube player inside the full draft preview and verified the member player after isolated approval and publication. The screenshot masks the YouTube artwork. The expanded editor unit run reported three save and publication test failures involving mocks that counted or misrouted the video-source request. [Browser workflow](evidence/draft-preview-fix/youtube-live-workflow.json) · [Draft preview layout](evidence/draft-preview-fix/youtube-live-draft-preview.png)

Azure frontend revision rooted-frontend-centralus--preview-yt-1202 is healthy and serves 100 percent of production traffic. Frontend digest sha256:a88b54c2eb0379e07a6a9ff40e2d6050c5fb1ca1e56d8a5c1573eb0fa253be66. The deployed shell returned 200 with same-origin framing and the correct referrer policy. The home page returned 200 and anonymous sessions returned 401. The authenticated December 2 production draft was not accessed for testing.

## Selected playback end follow-up

Release commit 4ab8f28ff72ce0c6a1775ac36edb327fa5f6cf3b adds an IFrame Player API check for the saved end timestamp to the shared Study Video Player. YouTube’s native end parameter remains in the embed URL. The check pauses active playback when YouTube’s video clock reaches or passes the selected endpoint. Full-video previews use the standard YouTube player without the check. [YouTube Player API reference](https://developers.google.com/youtube/iframe_api_reference)

The build, targeted lint, six component unit tests, and the draft and published reader browser regression passed. The opt-in live stop test loaded the approved sermon player in isolated Study Studio and removed the native end parameter from the outbound embed request. Headless Edge and Chrome did not buffer the media, so the stop could not be independently verified with the live stream in those runs.

Azure frontend revision rooted-frontend-centralus--video-stop-1202 is healthy and serves 100 percent of production traffic. Frontend image digest sha256:92245e3c93f431a06ac515ec3d73939ef2289342df84cb8a3ef2a473bb48cbf2.

## Reader navigation and listening follow-up

Release commit 97fd5215f5b8a1263e92a875c33b90686e8545a9 adds a collapsible listening panel and a left-side section menu. Once a reader starts listening, the player brings each selected video into view, requests playback, and resumes narration when the clip reaches its saved endpoint. A blocked autoplay attempt offers manual playback or a skip.

The PostgreSQL test verified narration parts, caching and publication withdrawal. The browser regression used media fixtures to verify audio-to-video-to-audio sequencing, the blocked-autoplay prompt, keyboard dismissal and the mobile menu. Live Azure Speech to YouTube handoff was not verified in a production member session. [Mobile menu evidence](evidence/reader-listening/member-sections-mobile.png)

Azure API and frontend revisions use suffix listen-menu-1202 and serve 100 percent of traffic. Homepage and preview shell returned 200. Anonymous session returned 401. No schema migration was required.


## Collapsed listening controls

Release commit d22ded3fde56185623b734f8163960c13466cf6e unpins the reader toolbar and its desktop sidebar when Listen to this study is collapsed. The published reader browser test verified that the collapsed summary scrolls out of view at desktop and mobile widths and that reopening restores pinning.
