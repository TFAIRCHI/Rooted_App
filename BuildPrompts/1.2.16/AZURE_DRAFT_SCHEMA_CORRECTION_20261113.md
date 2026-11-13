# Azure draft HTTP 400 correction

## Confirmed cause

A live request using the deployed draft schema returned HTTP 400, code `invalid_json_schema`, parameter `text.format.schema`: the content object's required array was missing `image`. The day schema inherited optional first-party image attachment metadata from the editor payload. Azure strict structured output requires every listed object property to be required. The local fake transport did not enforce this provider rule.

## Correction

All three writing variants (plain, quiz, matching) omit image attachment metadata, which belongs to the separately authorized visual task and attachment service. A regression test recursively checks Azure required-field completeness for all three variants. Failed workflows show an inline retry action and no longer show the direction-review action that sent users back through repeated confirmation.

Retry rebuilds failed day requests using the current schema and preserves the previously confirmed plan. No automatic paid-provider retry or study creation was performed on a historical user run.

## Verification

- Reproduced the exact schema rejection against the real production Azure endpoint.
- After correction, the real configured model returned a fully validated Prodigal Son study for `2026-11-16`: body length 1,928 characters, quiz present, all seven evidence fields present. Usage: 1,813 input and 971 output tokens. This provider probe did not save production study content.
- Backend typecheck, lint and 59 unit tests passed; frontend typecheck and 60 unit tests passed; workflow PostgreSQL integration passed, including persisted draft mapping and replay-safe confirmation.
- Both production image builds passed. API readiness returned HTTP 200 with database connected, current schema and enforced tenant isolation.

## Deployment

Source: `1f2c41b`.

Backend: `cowriter-schema-20261113-1`, digest `sha256:be235420b5f094074c804d3bbef3a0dea96933016262f77b7a1456a1d08137b5`.

Frontend: `cowriter-schema-20261113-1`, digest `sha256:853db0b73cd1ef0c9934c4325038abfbb80f827670ba02d7f3f7bb521176956f`.

Healthy revisions: `rooted-api--schema1-111326`, `rooted-worker--schema1-111326`, `rooted-frontend-centralus--schema1-111326`. Frontend has 100% traffic. Exactly one active worker replica remains; its previous revision was deactivated. No migration was required.
