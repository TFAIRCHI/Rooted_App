# Azure neural study narration — November 16, 2026

Release tag: `neural-audio-20261116-1`. Pricing research is separate: [pricing model](../../research/pricing-20261116/pricing-model.md). No commercial pricing or billing code changed.

## Implementation

Published reader pages use native MP3 playback instead of browser speech synthesis. Narration uses Azure Speech's standard neural `en-US-AvaMultilingualNeural` voice at a slightly slower rate. It reads the published title, Scripture, study text, reflection, questions, quiz choices and application. It does not read quiz answer keys or accept arbitrary synthesis text from a browser.

Playback is user initiated, with seeking, pause/resume and stop through native audio controls. It stops on navigation and has retry/read-text messaging. Unpublished/draft/sample previews do not invoke the paid provider. Studies over 8,000 narration characters or 1,200 words are rejected rather than silently truncated at the real-time service duration limit; longer-form narration requires future chunking/batch work.

The API checks current public access and active publication before serving and again after synthesis. A cache is scoped to church, publication, text and voice. Private MP3s reside in `rootedstudyimages/study-audio`; metadata, integrity hashes, reservations, leases and bounded retry attempts reside in `study_narrations`. Byte ranges support native seeking. Cache reads remain available when the new-synthesis allowance is exhausted. All HTTP audio responses use `no-store`; a file already downloaded to a device cannot be recalled.

Migration: `044_study_narrations.sql`, additive, with forced tenant RLS and cascading metadata removal when a publication is purged. Blob cleanup after permanent purge is not automated by this migration; objects remain private and unreachable through the reader once withdrawn/purged. Set an appropriate storage retention/cleanup policy before scaling retention commitments.

## Azure configuration

Reuse `rooted-ai-components` (AIServices S0, East US). No new Speech resource or voice deployment was required. API system identity `e11c5aef-df7b-4131-bc9e-639d159a8fcb` received:

- Cognitive Services Speech User on that cognitive resource.
- Storage Blob Data Contributor on the new private `study-audio` container only. Image storage grants remain unchanged.

API settings:

```text
STUDY_SPEECH_ENABLED=true
AZURE_SPEECH_ENDPOINT=https://rooted-ai-components.cognitiveservices.azure.com
AZURE_SPEECH_RESOURCE_ID=/subscriptions/5704fb14-2bf3-48cd-b8fd-b2799aca2e1a/resourceGroups/rooted_study_app/providers/Microsoft.CognitiveServices/accounts/rooted-ai-components
AZURE_STUDY_AUDIO_STORAGE_ACCOUNT=rootedstudyimages
STUDY_SPEECH_MONTHLY_CHARACTERS=250000
```

No Speech keys or bearer tokens are placed in the frontend, application secrets or source. The provider uses the API managed identity and Entra authentication. A live bounded provider preflight from the API returned HTTP 200, `audio/mpeg`, 42,048 bytes for a generic welcome sentence using this identity and voice.

The operational synthesis cap is per church per UTC month. Reservations include failed/uncertain provider attempts; at most three attempts per recording, with a cooldown. These are operational spend bounds, not subscription billing entitlements or an exact provider invoice meter. At the researched East US standard-neural reference meter of $15/million characters, 250,000 raw text characters are approximately $3.75 before SSML accounting differences, storage and transfer.

## Validation and rollout

- Speech SSML escaping and fixed-voice provider request test passed.
- Isolated PostgreSQL audio integration test passed: one generation across repeated/range reads, recorded allowance usage, foreign-church rejection and withdrawal access revocation.
- Existing study lifecycle suite passed (nine tests); two reader audio component tests passed.
- Contract checks, frontend/backend TypeScript, lint and both production builds passed.
- Live public reader acceptance passed in headless Chrome using a click on native play: 232.512-second MP3, playback started, readyState 4, HTTP 206 byte-range response. Desktop and 390px mobile screenshots were inspected; mobile document width remained 390px with no horizontal overflow.

Deploy the migration job, then API and frontend. The worker has no changed behavior and retains `publish-fix-20261115-1`. Preserve secrets, auth, scale, networking and image-provider settings.

Backend registry digest: `sha256:486b6b8e042b032af9c75e0fd25f7cbdc2a18869dc1713f81a9bc4858287ecc0`.

Frontend registry digest: `sha256:0f7fb42bee2f1f49d78984ef4522b41cf8cb8634e03ea5885b8845a658c787f9`.

Production migration `rooted-migrate-snr5oth` succeeded and logged `Migrations applied`. API `rooted-api--neural-audio-1116` returned HTTP 200 readiness with database connected, schema current and tenant isolation enforced. Frontend `rooted-frontend-centralus--neural-audio-1116` is Healthy with 100% traffic. Worker was not updated.

The existing published Victory Baptist study returned HTTP 200 `audio/mpeg`, 2,790,144 bytes, on first preparation (about 14 seconds). Subsequent browser playback used HTTP 206 from cache. Read-only cache inspection confirmed voice `en-US-AvaMultilingualNeural`, state `ready`, 3,175 reserved text characters and exactly one synthesis attempt after both accesses. This is roughly $0.048 in raw-text synthesis at the researched reference rate, plus SSML accounting/storage/transfer; not an invoice assertion. No sermon, study approval or publication was changed.

Local browser evidence and sample MP3: `.local/audio-verification/` (not included in production images). Pricing billing evidence was captured before these bounded speech checks; provider billing can appear later.

Rollback: restore API/frontend to `publish-fix-20261115-1`; retain the additive schema and private container. Set `STUDY_SPEECH_ENABLED=false` to stop new synthesis while retaining cached audio reads in the new version. Do not remove shared cognitive/storage resources used by other features.
