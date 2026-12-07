# Male narration and reading pauses — November 16, 2026

Release: `male-voice-20261116-1`, API only. No schema, frontend, worker or pricing change.

- Voice changes from Ava to standard neural `en-US-AndrewMultilingualNeural`.
- SSML adds 200 ms to natural sentence-boundary silence, and a 700 ms explicit break between paragraphs. Speaking rate remains 5% slower than normal.
- Narration cache keys include an explicit profile version as well as voice and published content. Old recordings are not served for the revised profile; new recordings are prepared on demand, using the existing allowance and deduplication.
- Existing approval and publication records remain unchanged.

Validation: targeted audio provider/cache/isolation/withdrawal tests, backend TypeScript and lint passed. Linux backend image built. A live managed-identity Azure synthesis preflight with Andrew and the new SSML returned HTTP 200, audio/mpeg, 76,896 bytes for a short generic sample.

SSML reference: [Microsoft sentence-boundary silence and break elements](https://learn.microsoft.com/en-us/azure/cognitive-services/speech-service/speech-synthesis-markup-structure).

Deployed API revision `rooted-api--male-voice-1116` is latest ready and receives 100% traffic. Registry digest: `sha256:1a6e7791ef54ed6ad48e0df7525c6f074c9a1060ab7303bb6a72d485347e19d7`.

Live verification on the existing published Victory Baptist study confirmed Andrew and profile `v2-sentence-200-paragraph-700`, HTTP 200 audio/mpeg, 2,951,136 bytes. Native browser playback passed with a cached HTTP 206 response and duration 245.928 seconds (previous Ava recording: 232.512 seconds). Mobile width remained within 390px. Evidence: `.local/male-voice-verification/`.

Rollback API to `neural-audio-20261116-1` if needed; no migration rollback is necessary.
