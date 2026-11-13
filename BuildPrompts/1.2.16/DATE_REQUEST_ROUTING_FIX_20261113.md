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

The user explicitly authorized deployment. Backend image `cowriter-date-20261113-2`, digest `sha256:0c86f912a71e7175116825ee4f9acf2ecf9d0d79305dc54d591fcce3230e8af6`, is deployed to `rooted-api--date2-111326` (Healthy, 100% traffic, ready replica, zero restarts) and `rooted-worker--date2-111326` (Healthy, one ready replica, zero restarts). The prior worker was deactivated. No migration or frontend release was required. Production auth options returned HTTP 200 with the existing production flags.

The release also adds a narrowly scoped validated fallback for new-study manager proposals, using only the supplied reviewed source and the existing confirmed draft creation path. It addresses the invalid-manager-plan stop reported in the Prodigal Son conversation. Backend typecheck and all 58 unit tests passed after this addition; the earlier 66 integration results apply to the date correction before this additional fallback.

Signed-in acceptance remains outstanding: start a fresh conversation for November 16 rather than repeatedly confirming the failed historical run. Verify that generation returns a saved study ID and that the study appears in the calendar. The remaining Step 11 quality, cost, pastoral approval/publication, recovery and rollback observations remain pending; deployment alone is not evidence that every reported confirmation loop has been resolved.
