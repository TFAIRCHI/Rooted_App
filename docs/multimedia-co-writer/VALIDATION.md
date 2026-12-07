# Multimedia validation record

## Genuine provider call

On December 1, 2026, the Azure transcript adapter completed a genuine structured Responses API call on the project's existing GPT-5.6 Luna deployment. The call used the current Azure CLI identity and a newly authored, three-cue WebVTT sample. It sent no church records and no YouTube metadata. The adapter's temporal validation used the supplied 95-second fixture duration.

- Cues spanned 8–27, 27–54, and 54–84 seconds.
- The model found a teaching movement about abiding in Christ and applying dependence on him to difficult conversations.
- The validated result covered 8–84 seconds, referenced all three cue IDs and attributed John 15:5 to the supplied text. It marked the excerpt contextually complete on the supplied evidence, and listed John 15:1–8 as inferred.
- Usage was 509 input tokens and 243 output tokens. [Normalized input and result](evidence/azure-transcript-smoke.json)

Each boundary matched the authored cue times. This run used a synthetic transcript. The genuine URL-only recording is covered below.

The production study-generation adapter then used the genuine transcript result as primary teaching evidence in a second live call with a fictitious church profile. GPT-5.6 Luna produced a John 15:5 study, selected the exact supplied candidate for placement before reflection, and gave a study-specific rationale. Structured response and source validation passed. Usage was 1,781 input and 906 output tokens. [Normalized placement result](evidence/azure-study-placement-smoke.json)

## Official YouTube player smoke

Chrome played the official YouTube IFrame API example on a loopback page with the application's frame allowlist and iframe referrer policy. Using the real player and its standard play button, a requested 10–25 second range entered the playing state at 10.026 seconds and reported ended at 25.011 seconds. The observed request trace contained no YouTube script or frame failures. This exercise verified the official range controls independently of transcript analysis and the Rooted application workflow. [Official IFrame API example](https://developers.google.com/youtube/iframe_api_reference)

On December 2, 2026, YouTube oEmbed identified the user-supplied recording as “Overflow | Pastor CT Townsend,” from Victory Baptist Church. The official player reported a duration of 1,710 seconds. On the same loopback harness, a 10–16 second test range entered playing at 10.038 seconds and ended at 16.017 seconds. These are playback test boundaries. [User-supplied recording](https://www.youtube.com/watch?v=I7Yx0DPqT1E)

The project owner authorized the recording for a Google Cloud analysis test. A request to the official Gemini 3.5 Flash endpoint with the YouTube URL and local Application Default Credentials was rejected with HTTP 403 and Google reason `BILLING_DISABLED` for `rooted-study-application`. The endpoint returned no analysis. Retry after the project is linked to an active billing account and Google recognizes the link.

After the billing setup retry, the Cloud Billing API confirmed the project was linked to a billing account. It reported `billingEnabled: false` for the project and `open: false` for the linked account. The Gemini retry again returned `BILLING_DISABLED`.

The next check returned `billingEnabled: true` and `open: true`. The same official Gemini 3.5 Flash call completed using the YouTube URL alone. Usage was 155,620 input tokens, including 42,740 audio and 112,794 video tokens, plus 458 output tokens. Google reported a normal stop. The response linked the sermon to Psalm 23:5 and proposed ranges of 1:51–4:05 for the gracious host, 11:55–14:00 for joy and peace, and 23:26–25:53 for grace and goodness.

The first range was independently opened in the official embedded player. Playback began at 111.021 seconds, and the displayed captions near 1:52, 1:56, and 2:03 supported the gracious-host theme, table, and cup imagery. The earliest spot-check showed a thought already in progress. This verifies the provider can analyze this recording from its URL and locate relevant material. It also shows why generated boundaries need review before publication. The other two ranges and the full Rooted workflow were outside this manual playback check.

After integrating the provider, the real adapter again analyzed the same recording. It reported 156,398 input tokens and 1,285 output tokens and returned three candidates with bounded evidence timestamps. [Adapter result](evidence/gemini-youtube-adapter.json)

The consolidated 1.4-minute Playwright run passed in the authorized disposable loopback environment. The Rooted worker used live YouTube Data API metadata and Gemini audiovisual analysis. Azure AI planned and drafted a Psalm 23:5 study. The study saved exactly one clip at 27:01–28:30 before reflection. A test contributor launched the official range preview and approved the excerpt. A separate test reviewer approved the study, and the 390-pixel member view initialized the actual YouTube player for that range. Moving and trimming ranges, simulated playback failure, and revoking playback are independently covered by the fixture test. [Workflow result](evidence/youtube-live-workflow.json) · [Contributor preview](evidence/youtube-live-contributor.png) · [Member view](evidence/youtube-live-member.png)

The analysis and drafting test used local Google and Azure CLI credentials. Both production YouTube keys separately returned valid metadata for the recording. A probe in the currently active Azure worker authenticated to Gemini through the production managed identity and returned HTTP 200 for a text-only request. The multimedia revisions have yet to run in Azure. [Cloud preflight](evidence/production-cloud-preflight.json)

## Local reproduction

Run `npm run typecheck` and `npm run build` from the repository root. The browser validation launches a disposable loopback PostgreSQL database and local OIDC. It uses the real application, API and test worker with controlled YouTube metadata and provider adapters. It deliberately replaces the browser player for deterministic success and failure states.

```powershell
$env:STUDY_VIDEO_E2E_FIXTURES='true'
npx playwright test frontend/e2e/multimedia-cowriter.spec.ts
```

Set `STUDY_VIDEO_EVIDENCE_DIR` to a repository-relative or absolute output path when updating visual evidence.

For the approved live sample, set `STUDY_VIDEO_E2E_FIXTURES=true`, `STUDY_VIDEO_E2E_LIVE=true`, `STUDY_VIDEO_PLATFORM_APPROVAL=2026-12-02.1`, and `STUDY_VIDEO_E2E_GOOGLE_PROJECT` for the test project. Supply a short-lived Google access token through `ROOTED_URL_TEST_TOKEN`. Supply the metadata key through `ROOTED_URL_TEST_METADATA_KEY` to exercise the real YouTube metadata adapter. Run `npx playwright test frontend/e2e/youtube-link-only.spec.ts` with Azure CLI authentication. Use test credentials or securely supplied authorized secrets and clear them after execution. The harness passes both credentials only to the isolated API/worker process.

The conversation regression reproduces two contributor reports. A pasted link finds the existing source and its saved role within the authorized workspace or study. A one-word “Supplemental” reply resolves the role for a new link. A clip request against completed analysis with zero usable candidates gives a direct reply and leaves the workflow without a queued plan. The active video stage is announced in chat. Rerunning analysis after an empty result explicitly requests a fresh attempt under the existing limits.

The saved-study edit regression verifies that the selected draft is the grounding source even when no sermon transcript is attached. The model receives the saved sections and verified KJV verses. Applying an opening and Scripture explanation preserves the existing Scripture references and all original blocks, including the video. A stale base revision is rejected. An isolated live Azure request using a synthetic December 2 draft returned both requested placements and preserved the sample's John 14:27 and Philippians 4:6–7 references.

The memory-verse regression uses a saved placeholder containing “Read and verify the supplied KJV context before use” on John 14:27 while the study's main passage is John 6:68. The browser verified that the draft preview and published member reader both render the actual John 14:27 text and omit the editorial instruction. Resolver tests cover the exact KJV citation, verse ranges, invalid references, and preservation of surrounding study text.

After approval moved to the platform, the same live browser scenario passed in 59.9 seconds with no church decision rows. It verified eligibility, analysis, contributor review, study approval and published playback under the platform setting.

### Results

| Check | Result |
| --- | --- |
| Contract generation and workspace type checking | Passed |
| Workspace and tooling lint | Passed |
| Workspace production build | Passed. Both final Linux/amd64 images built. The frontend image returned HTTP 200 on loopback with the expected YouTube frame allowlist. |
| Unit and adapter suites | 82 frontend, 76 backend, 4 operations passed on the final dependency lock. |
| Existing PostgreSQL workflows and publication | 13 tests passed across Co-Writer, revision lifecycle, guided study creation and contributor publication |
| Focused multimedia PostgreSQL scenarios | Passed durable processing, authorization, timeout/retry behavior, in-flight cancellation, privacy erasure, retention, reuse, multi-day draft selection and targeted revision adoption |
| Multimedia browser scenario | Passed through routed local adapters, including multiple sources, role selection, analysis, preview, trim, separate contributor and reviewer approvals, publication, mobile range layout, player failure fallback and completion |
| Live URL-only browser scenario | Passed with genuine metadata, Google analysis, Azure drafting, test review/publication and official player |
| Final multimedia provider, preference and payload unit checks | Nine passed |
| Co-Writer PDF parser upgrade | Text extraction smoke passed. Runtime npm audit found zero vulnerabilities. A full dependency audit still reports development tooling advisories. |

### Visual review

Reviewed the desktop Co-Writer attachment, multi-source Studio, analysis stages, editor, contributor approval, reviewer panel, desktop reader, 390-pixel reader and fallback. Corrected a narrow source-role dropdown and a mobile player that could overflow by seven pixels. Player renders a source link in previews too narrow for the official minimum embed dimensions.

- [Co-Writer attachment](evidence/cowriter-attachment.png) · [Study Studio sources](evidence/studio-sources.png)
- [Analysis in progress](evidence/analysis-in-progress.png) · [Teaching candidates](evidence/analysis-complete.png)
- [Segment editor](evidence/segment-editor.png) · [Selected preview](evidence/segment-preview.png) · [Contributor approval](evidence/segment-approved.png) · [Study review](evidence/study-review.png)
- [Desktop study](evidence/member-desktop.png) · [Mobile study](evidence/member-mobile.png) · [Playback failure](evidence/member-playback-failure.png)
