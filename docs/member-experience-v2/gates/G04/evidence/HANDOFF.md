# G04 visual QA handoff

See [VISUAL-REVIEW-r1.md](../VISUAL-REVIEW-r1.md) for criterion-level findings, image IDs, screenshots, and scope limitations. Visual QA changed that report and this evidence directory only. The reviewed interfaces use homepage bundle schema version 1 and the `/api/v1` study endpoints. Visual QA made no source edit or commit.

Run `node docs/member-experience-v2/gates/G04/evidence/visual-walkthrough.mjs` from the G04 worktree after RELEASE confirms an isolated candidate and authorizes the initial synthetic publication. Set `G04_VISUAL_IMAGE_PAIR` from the stage manifest and `G04_VISUAL_MORGAN_PASSWORD` from the documented local fixture. The initial run requires the synthetic homepage to be published with Study Reader off. The read-only modes use the exact replacement image manifest and the existing published configuration.

| Run | Result |
|---|---|
| Initial walkthrough | Legacy, reviewed publication, reading persistence, layout widths, playback, and advisory UI exercised. Two guest assertions needed harness corrections. [Initial results](visual-walkthrough.json) |
| `--guest-followup` | Archive, reference text, church attribution, and clipboard passed. The foreign render was a 404 view with streamed HTTP 200. The enlarged keyboard focus was hidden. [Guest results](visual-guest-followup.json) |
| `--focus-repair-1` | Enlarged keyboard focus, scaled layout, canonical tablet, and denial passed. Normal-width save stored the prior section. [First repair results](visual-focus-repair-1.json) |
| `--focus-repair-2` | Final exact frontend passed keyboard save, reload, resume, and re-save at 390 px and fully visible keyboard focus at 320 px with 200% text. Both final screenshots were independently reviewed. [Final results](visual-focus-repair-2.json) |

Final staging frontend source is `b6b007dd34fcf0607e6d6e586e7cc3948a2216ad`. ORCH owns production promotion and pilot verification. The browser playback used a local WAV fixture, and the advisory UI showed zero suggestions on the published synthetic fixture.
