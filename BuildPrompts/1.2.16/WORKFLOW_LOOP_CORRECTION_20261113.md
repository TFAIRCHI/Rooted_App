# Workflow creation and confirmation correction

## Findings

The creation detector omitted singular `study` and common articles, so a direct `Create a study` request with a valid passage remained advisory conversation. Preparing that conversation could then produce a manager image task while the permission check examined only the generic prepare instruction. It failed with `Image generation requires an explicit user request` despite the original request asking for an included image. The three separate intention, direction and creation controls compounded the apparent loop.

## Deployed correction

- Direct singular creation with a supplied Scripture passage enters structured planning immediately.
- Pending creation preserves user instructions across conversation and prepare messages.
- Image authorization recognizes the requested visual through the same exclusion-aware task classifier used for progress.
- After reviewing source notes and the proposed plan, `Confirm plan & create draft` atomically confirms intention, validates direction and queues draft generation. Command replay is idempotent. Existing separate review/approval/publication authority remains enforced.

## Evidence

The PostgreSQL integration scenario uses the Prodigal Son passage and `There should be an image included` wording. It verifies a structured plan, manager-plan recovery, the requested calendar date, one creation confirmation, replay safety and a persisted draft mapping. Another scenario verifies the selected November 14 draft stays unchanged while a new November 15 draft is saved. Backend typecheck, 58 backend unit tests, workflow PostgreSQL integration, backend lint, frontend typecheck, 60 frontend unit tests, and both production image builds passed. Fixtures use a fake provider; these are not claimed as live model-quality acceptance.

## Production release

Source: `7182571` and `1f8a376`.

Backend tag: `cowriter-flow-20261113-2`; digest `sha256:4687b6c91648eff71b6944f1e5f3263f53fa7f0d1de6443c6906e2a3442f5e7b`.

Frontend tag: `cowriter-flow-20261113-2`; digest `sha256:871e4487f113163b03377ca6abb138de821154d2fe6735c0e809f1f81d2c5bcc`.

API: `rooted-api--flow2-111326`. Worker: `rooted-worker--flow2-111326`. Frontend: `rooted-frontend-centralus--flow2-111326`. The previous worker was deactivated after the new worker became healthy. API readiness returned HTTP 200 with database connected, current schema and enforced tenant isolation. No migration was required.

The signed-in production creation journey and pastoral quality acceptance have not been independently performed in this session. Historical failed workflow records remain historical; deployment does not silently resubmit paid model work. Step 11 remains open for actual signed-in production acceptance.
