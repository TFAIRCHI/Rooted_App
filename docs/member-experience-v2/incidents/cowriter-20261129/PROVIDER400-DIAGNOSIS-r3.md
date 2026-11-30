# Provider HTTP 400: read-only diagnosis r3

Checked approximately 2026-11-30 04:35–04:36 UTC, following the reported first-day generation failure after plan acceptance. No provider calls, database reads, session access, application writes, deployments, or cloud configuration changes were performed. No source document, prompt, response content, identity, or credential was retrieved.

## Observed production metadata

The worker's current latest and latest-ready revision both report `rooted-worker--cw-compat-fix-1129`. Its image is:

```text
rootedtogethercr-dudpd0aebzeqewa2.azurecr.io/rooted-backend@sha256:bff5443679c4270dfa51848eaf75c35eae23978c9395328a0c6f7b42705b0ec2
```

This establishes the currently deployed worker, not which worker handled the reported failed job.

## Log evidence and its limits

- A restricted Log Analytics query since `2026-11-30T04:00:00Z` found no API/worker rows containing HTTP 400 or `IntegrationError`.
- A coverage query found no API or worker console rows after 04:00 UTC. The broader two-day coverage query found only three API rows on `rooted-api--g03-homepage-r2-1128`, from `03:53:50.3338196Z` through `03:55:05.3626289Z`, and no worker rows.
- A read-only `rooted-worker` console-tail check with a 100-row limit returned two parseable CLI connection records and no matches for the exact known HTTP 400 message or `IntegrationError`. Its sanitizer prints only timestamp/known-message booleans if a match exists.

The retained `release/provider400-*` query, result, and sanitizer files contain only selected technical metadata. These checks do not establish that the generation failure did not occur. They establish that the queried logs do not supply its timestamp, worker revision, request ID, provider code, or provider parameter.

## Source evidence explaining unavailable provider detail

`backend/src/integrations/http.ts:34–36` cancels a non-success provider response body without reading it, then throws an `IntegrationError` with application code `PROVIDER_HTTP_ERROR` and message `Provider returned HTTP ${response.status}` for an HTTP 400. Its application `statusCode` becomes 502. This is a source-derived mapping, not a provider error code observed in production logs.

`backend/src/modules/study-workflows.ts:514` catches the generation error and retains its message when it has a `statusCode`. The failure path at line 522 persists that generic failure message and marks the task `generation_failed`; it does not log the provider's rejected parameter or schema error. `backend/src/workers/worker.ts:14` only logs the error name when an error escapes the whole worker iteration.

The provider's actual rejection body was discarded by the transport path. The available evidence therefore cannot distinguish strict JSON schema rejection, unsupported model/parameter/input shape, or provider configuration. None of these causes is asserted here.

## Remaining verification boundary

Determining which worker revision processed the reported job requires permitted job timestamps and rollout metadata. No database read or temporary diagnostic job was started in this investigation. Even job metadata is unlikely to recover a provider error body discarded before persistence. Any paid provider reproduction or new instrumentation requires its own explicitly bounded authorization and must retain only technical error fields.
