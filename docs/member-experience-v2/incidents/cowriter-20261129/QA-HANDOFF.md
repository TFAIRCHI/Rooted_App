# Independent impacted browser QA — 2026-11-30 UTC

Bounded real Chrome workflow acceptance PASS, with two preserved test-fixture corrections. This verifies the repaired packaged image through the actual unchanged frontend, PDF.js, API, worker, and synthetic PostgreSQL database. It does not verify live AI quality, production deployment, or the owner's actual retry.

Source freeze: `bf8380abdfe3f9ef063920c25ee46461cdc29f53`. Direct restricted `docker inspect` confirmed both isolated API and worker use `sha256:2a428ae27b6ca371dd8ed2edb00baa3d7992bbc556797d971de820c315a3f018`, configured tag `rooted-backend:fix-kjv-corpus-20261129-1`. Unchanged frontend: `rooted-frontend:v2-g03-homepage-20261128-5`, image ID `sha256:bb64021ca8fa85037b66874bda5fd2b89b2b9ab83da1b1c697852d76a4e7dec3`.

RELEASE explicitly marked isolated stage READY before the browser began: frontend `http://127.0.0.1:3334`, backend4505, own network `rooted-cowriter-20261129`, new synthetic database `gather_cowriter_20261129_1af3dc60213e4a6e83975a4d24a85123` on existing loopback PostgreSQL54350. RELEASE reports providers disabled, `GATHER_E2E=true`, `ROOTED_WORKFLOW_FIXTURE=true`, `NODE_ENV=test`. Synthetic Anna contributor in Grace Church was used. No roles or grants were modified.

## Actual observations

- Installed Google Chrome executable, headless, fresh browser context; real UI demo username/password sign-in.
- Generated a well-formed, selectable-text PDF containing John3:16 and fictional Cedar Group notes. Used actual `Planning source file` input; unchanged PDF.js decoded it. UI displayed ready then accepted attachment. API returned extracted John3:16 and fictional-note text.
- Actual Send button posted `/api/v1/churches/10000000-0000-4000-8000-000000000001/study-workflows`: HTTP200, `plan_queued`; worker then produced `direction_review` with3 days and no drafts yet. No generic digest failure appeared.
- Reload preserved conversation, original request, and ready plan. Actual `Review agreed direction` and `Confirm direction & generate 3 drafts` buttons sent `/plan` and `/confirm`, both HTTP200.
- Worker reached `drafts_saved` for workflow `f42a3fbd-7b53-41fc-885f-6663b39a7c13`. Exactly3 new slots,3 mapped content drafts; each status `draft`, approvalId null, livePublicationId null, with populated title/body/reflection/discussion/application/references. No publication or outbound command was issued.
- Final read-only continuation reopened that same saved conversation in a fresh Chrome context and reloaded it again. Actual UI showed `All study days saved` and3 study links; API again confirmed3 private unapproved/unpublished drafts. Continuation issued zero workflow POSTs and no browser page errors.
- Fixture plan dates are2027-01-25,27,29 and theme `Fixture: honest faith`. These are deterministic fixture outputs, not assessed model date interpretation or live AI teaching quality.

## Evidence and bounded fixture corrections

Executed from the isolated worktree:

```text
node docs/member-experience-v2/incidents/cowriter-20261129/qa/browser-pass.mjs
node docs/member-experience-v2/incidents/cowriter-20261129/qa/finish-existing.mjs
docker inspect rooted-cowriter-20261129-api rooted-cowriter-20261129-worker rooted-cowriter-20261129-frontend --format '{{.Name}} imageId={{.Image}} configuredImage={{.Config.Image}}'
```

First attempt used the supplied Morgan fixture, whose seeded admin role lacks authoring capabilities: launcher absent. Preserved `qa/attempt1-morgan-result.json` and `qa/attempt1-morgan.png`; no workflow POST occurred. RELEASE identified existing Anna authoring fixture; switching accounts was focused fixture correction1, without grant mutations.

Second attempt completed all workflow writes and draft checks, then failed an incorrectly typed harness heading (`All study drafts saved`). Actual screenshot and source both showed `All study days saved`. Preserved `qa/attempt2-anna-result.json` and `qa/attempt2-heading.png`; `qa/browser-result.json` honestly retains that failed harness result. Corrected heading in the script, and used focused correction2 `qa/finish-existing.mjs` to inspect only the already saved run. `qa/finish-existing-result.json` reports PASS. No regenerated duplicate workflow or further repairs.

Both final screenshots were directly opened with `view_image` and visually inspected: `qa/01-pdf-plan.png` shows accepted PDF,3-day plan response and review button; `qa/02-three-private-drafts.png` shows saved completion and3 links. The unchanged compact panel's rightmost header control is partly clipped at this desktop size; this preexisting presentation observation is outside the packaging fix and no broad visual acceptance is claimed.

Only QA scripts, synthetic PDF, results, screenshots and this handoff were written by QA. No app/source, ledger, cloud, real owner data/session, provider, role, schema, publication, notification, or production changes. Production deployment/smoke and actual owner retry remain separate pending acceptance items.
