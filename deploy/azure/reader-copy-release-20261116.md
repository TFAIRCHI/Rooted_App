# Reader audio copy correction — November 16, 2026

Removed the sentence “Listen in a natural Azure AI voice.” from the reader audio panel at the user's request.

Frontend-only release: `reader-copy-20261116-1`.
Registry digest: `sha256:cc50c69a264e45e2057cd75554cd3878729b818cf024245267dfb597c0f801f8`.
Production revision: `rooted-frontend-centralus--reader-copy-1116`.

The production frontend build and TypeScript check passed. Deployment verification reported Healthy with 100% traffic. The public Victory Baptist study returned HTTP 200 with the removed sentence absent and the audio player present. Narration behavior was unchanged.
