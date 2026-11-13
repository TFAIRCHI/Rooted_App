# Explicit requested date routing — 2026-11-13

## Reported behavior

A user opened the Co-Writer from the November 14 study and asked for a new study on November 15. The workflow silently replaced the requested date with the selected study's date, so the later draft step targeted November 14.

## Correction in the local candidate

- An explicit ISO or month/day in the request now takes precedence over the selected study date.
- If the requested and selected dates differ, the workflow removes the selected-study write binding and starts a new series. The existing study remains unchanged.
- The request text remains the reviewed source for Scripture references; the new workflow requires its normal source/intention and per-day confirmations.
- The requested date determines the church-local week anchor and is included in the manager's allowed date scope.
- The planner's result is constrained to one study on the explicitly requested date for this one-day request.

## Verification

The isolated PostgreSQL integration scenario selected a draft on `2026-11-14`, requested Romans 1:6 for `2026-11-15`, ran with manager orchestration enabled, and verified:

- the workflow had no selected study binding and planned exactly `2026-11-15`;
- the manager scope authorized `2026-11-15` and had no selected study target;
- a new private draft and image candidate were produced for November 15;
- the selected November 14 draft retained its original head revision.

Backend typecheck, ESLint, unit tests (58 passing), the targeted PostgreSQL integration test, and the full restricted-PostgreSQL integration suite (66 passing) passed.

## Release state and remaining work

This correction is local source only; it has not been built, pushed, or deployed. The [deployment handoff](DEPLOYMENT_HANDOFF.md) reserves ACR publication and Azure Container Apps rollout for the owner-operated release process. The overall plan therefore still has **1 step remaining: Step 11, production rollout and owner acceptance**. After release, repeat the November 14/15 scenario in the signed-in pilot, inspect the specialist ledger, confirm the new November 15 study appears, and verify the November 14 study is unchanged. Then complete the remaining owner-operated quality, cost, pastoral review/publication, worker recovery, and rollback checks in the [production rollout record](PRODUCTION_ROLLOUT_RECORD_20261112.md).
