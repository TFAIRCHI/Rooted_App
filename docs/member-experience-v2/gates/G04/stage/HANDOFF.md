# G04 local staging handoff

Preflight prepared from worktree baseline `ab4e5b2` under the D010 loopback staging approval. The new G04 database is `gather_g04_stage_ee902daaecaa46a8a72a2bb8c2566941` on the existing labelled G03 fixture-only PostgreSQL cluster at `127.0.0.1:54350`.

`python docs/member-experience-v2/gates/G04/stage/prepare-database.py` verified the source fixture and created the database by bounded `pg_dump` and transactional `pg_restore`. The 13,153,971-byte source was below the 64 MiB bound. The binary archive stayed in memory and excluded transient sign-in flows and sessions. All 50 applied migration checksums match the frozen manifest in both databases. The restored fixture matches the source checks. The runtime role lacks superuser and bypass-RLS attributes and sees zero publication records without tenant scope. Exact details and the archive digest are in `database-preflight.json`. This operation queried and backed up the G03 fixture database without changing its rows.

## Launch and verify

Run from the G04 worktree with the two complete `sha256:…` Docker image IDs supplied by ORCH.

```powershell
$stage = 'docs/member-experience-v2/gates/G04/stage'
& "$stage/start-stage.ps1" -BackendImageId $BackendImageId -FrontendImageId $FrontendImageId
node "$stage/verify-stage.mjs"
node "$stage/create-archive-fixture.mjs"
```

The launcher requires local Linux/amd64 images and uses their immutable IDs with `--pull=never`. It uses the isolated fixture runtime login, starts the labelled G04 API and frontend on their own labelled Docker network, and records the exact running image IDs and loopback-only published bindings in `stack-state.json`. Expected frontend `127.0.0.1:3335` and API `127.0.0.1:4506` were free at preparation. Only the fictional Grace UUID is in the pilot allowlist. The worker is omitted and external services, speech, image generation and CoWriter are disabled.

`verify-stage.mjs` checks readiness and schema enforcement, the existing guest study URL, cross-tenant denial, Morgan’s homepage configuration and publication access, provider status and the uncached audio response. It also checks that the existing Grace homepage is published and the guest Reader experience API returns 404 before browser activation. It writes `stack-preflight.json`. Readiness checks create a synthetic Morgan auth session.

The archive initially has one real synthetic publication, **A welcoming home for the Word**, with reference John 6:68 and publication ID `69adb123-5bb6-4b01-b8a7-a5a4a197484b`. The archive fixture script uses the existing October 23 slot and adds Anna as an assignee through Morgan’s authenticated slot endpoint, retaining the original assignee, date, time and timezone. Anna creates and submits a manual revision. Morgan approves it through the existing approval workflow, publishing to the web. The script verifies that the original publication remains present and records both publication IDs and references in `archive-fixture.json`. It does not change homepage settings or the prior publication.

## Independent browser verification

- Grace homepage `http://127.0.0.1:3335/c/grace` and original study `http://127.0.0.1:3335/c/grace/studies/69adb123-5bb6-4b01-b8a7-a5a4a197484b`.
- Use `/sign-in` and expand **Local demo username and password**. Morgan’s established fictional credentials are in `../../G03/stage/RELEASE-HANDOFF.md`. The builder is `/settings/homepage?church=10000000-0000-4000-8000-000000000001`.
- Grace’s current homepage snapshot has `homepage=true` and `studyReader=false`. Independent QA owns activating Study Reader through the editor’s saved preview, review and publication steps. No SQL flag changes.
- The exact app has no built-in local audio storage mode. The existing integration test injects a narrator and store into the real API handler and uses dummy bytes for HTTP assertions. VISUAL-QA will simulate only the chosen synthetic publication’s audio response in Playwright, using a playable locally generated WAV and byte-range responses. That check tests browser playback, seeking, speed and resume with real media bytes. Use an unmocked request to verify the exact stack’s disabled-provider behavior. Live synthesis and Azure blob retrieval remain unverified in this local stage.

## Exact stage results

Local release preflight passed on commit `823287fd93e4770c6502d5c48de07b7d07e819b8`. Both containers matched the authorized images and loopback port bindings in `stack-state.json`.

- Backend `sha256:7aa316eeb52a65c5d69e7dbd8f67ce148cac865e7d4d7bd40d564d4cabc474ba`.
- Frontend `sha256:3b8821979d78ce5efe11c8f2429248b0bbb388e866c19c20af96b662cd130dc1`.

The launcher completed on the first attempt. `verify-stage.mjs` passed on the first attempt and wrote `stack-preflight.json`. Readiness reported the current schema and enforced tenant isolation. Before QA, the legacy Grace study returned 200, the disabled experience route and cross-tenant checks returned 404, and Morgan had configure and publish access. External provider status returned disabled and unconfigured. A real audio request returned 503 with `SPEECH_UNAVAILABLE`. A follow-up query confirmed zero narration rows and zero provider connections.

The archive fixture script's first slot update hit the client timeout. The G04 database showed the assignment had committed. A focused rerun observed that assignment, skipped the update and published the fixture through the approved API workflow. The guest archive contains both studies. The new study **Hope beside still waters** has references Psalm 23:1–3 and John 10:11, publication ID `567b3ce7-ddd7-4728-af26-48283ec5d362`, content ID `9f330860-54c3-41f8-aa1c-44ab89a05fa8` and slot ID `8c82fd81-78e0-407d-a962-4b6ed8d73843`. Its original draft body includes consecutive spaces for the editorial advisory check. The G03 source still has one publication and the October 23 slot retains only its original assignee.

Independent browser acceptance and the scoped WAV playback check remain with VISUAL-QA. Production promotion remains with ORCH. RELEASE performed no application build, source commit, canonical migration, cloud operation, production write or external provider call.

## Frontend revision 2

ORCH authorized a frontend-only refresh for source `2313b7d`. Running `replace-frontend.ps1` with the full authorized commit and image ID replaced the stage frontend with `sha256:37ecb562d2a966756b5597a1ab420b5560a332328f244a1a9b9b868d706bd67d`. The prior frontend container is stopped under the G04 backup name for recovery.

The check verified the same backend container, database and public origin. The reviewed Grace homepage publication version 2 and both archive fixtures returned identical API response bodies before and after replacement. Backend readiness, the Grace homepage, both study readers and both Study Reader experience APIs returned 200. Exact IDs and statuses are in `frontend-replacement.json`. VISUAL-QA received the updated stage URL for a targeted browser retest.

## Frontend revision 3

ORCH authorized a frontend-only refresh for source `b6b007dd34fcf0607e6d6e586e7cc3948a2216ad`. Running `replace-frontend.ps1 -Revision 3` with the authorized commit and image ID replaced the frontend with `sha256:7e6b2dffd06638f627b3d4ac34f14318cd15ee32b2b74074a2380bfe7900d4fb`.

The backend container, database and loopback origin remained the same. The reviewed Grace homepage publication version 2 and archive responses matched byte for byte. Backend readiness, the homepage, both study readers and both experience APIs returned 200. The two earlier frontend containers remain stopped under separate G04 recovery names. Revision 3 results are in `frontend-replacement-v3.json`; prior evidence is retained. VISUAL-QA received the updated stage.
