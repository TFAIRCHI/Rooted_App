# CoWriter request req-pc6: sanitized production log diagnosis

Read-only Azure investigation on 2026-11-30 UTC (2026-11-29 America/New_York). No app, cloud configuration, provider, schema, media, or session changes were performed. No user document, transcript, or prompt content was retrieved.

## Direct observations

The existing Log Analytics workspace `workspacerootedstudyapp9de7` reports 30-day retention. A filtered query of `ContainerAppConsoleLogs_CL` over the preceding two days returned one exact `req-pc6` match:

| Field | Observed value |
| --- | --- |
| Timestamp UTC | `2026-11-30T03:55:05.3626289Z` |
| Timestamp America/New_York | `2026-11-29 22:55:05 EST` |
| Container app | `rooted-api` |
| Request ID | `req-pc6` |
| Revision | `rooted-api--g03-homepage-r2-1128` |
| Top-level error code | `internal_error` |
| Error type | `Error` |
| Nested error code | Absent |
| Known technical error message equality | `err.message == 'KJV corpus digest mismatch'` returned **true** |
| HTTP route / method / status | Absent in this log row; not established from log evidence |

The server-side query projects selected technical fields and stack frames only. It checks the known technical error message using equality and returns a boolean, without returning unrestricted error messages or log bodies. The retained `log-query.json` and `log-query-result.json` contain the query and sanitized response.

Observed stack frames, in order:

```text
corpus                        dist/src/integrations/kjv.js:16:15
resolveKjv                    dist/src/integrations/kjv.js:34:18
anonymous                     dist/src/integrations/study-workflow.js:79:68
Array.map
prepareWorkflowRequest        dist/src/integrations/study-workflow.js:79:51
queuePlan                     dist/src/modules/study-workflows.js:274:21
process.processTicksAndRejections
newWorkflow                   dist/src/modules/study-workflows.js:181:5
anonymous route handler        dist/src/api/study-workflow-routes.js:55:26
Database.transaction          dist/src/infrastructure/database.js:51:28
```

The current production API metadata, inspected through an explicit restricted `az containerapp show --query` projection, reports:

```text
image: rootedtogethercr-dudpd0aebzeqewa2.azurecr.io/rooted-backend@sha256:92988a9e5248582750cc4a5c524101ed6cfa584ea37128d38435b099fde69962
latest revision: rooted-api--g03-homepage-r2-1128
latest ready revision: rooted-api--g03-homepage-r2-1128
```

## Scope of conclusion

This exact failed request reached workflow preparation and threw the KJV corpus digest mismatch error. These observations establish the immediate exception, without establishing why the deployed corpus bytes differ from the expected digest. They do not establish a PDF parser failure or provider failure. The source and deployed artifact must be compared separately before choosing a fix.

The optional Azure CLI `log-analytics` extension was absent. No extension or CLI configuration was installed or modified; the successful query used the existing Azure CLI `rest` command and existing Azure credentials against the Log Analytics read API.

## Bounded deployed asset check

A subsequent authorized read-only check executed only Node `fs.readFileSync` and SHA-256 against `/app/backend/dist/scripture/kjv-1769-vpl.txt` in the existing API and worker containers. It printed file path and digests only. No resolver, provider, or database calls were made. Both container exec commands exited zero. The repeatable helper is `asset-hash-check.py`.

| Container / observed revision | Raw SHA-256 | SHA-256 after CRLF-to-LF normalization in memory |
| --- | --- | --- |
| API / `rooted-api--g03-homepage-r2-1128` | `1fbc6a35f4949a027f969187dbb7ca5418f86ac033ac5352d70c4fc73305031a` | `7f46250da578d6256d195475c4c94b3909665fc7712efaf1989a58c38bf3c69e` |
| Worker / `rooted-worker--ux-migration-1122` | `7f46250da578d6256d195475c4c94b3909665fc7712efaf1989a58c38bf3c69e` | `7f46250da578d6256d195475c4c94b3909665fc7712efaf1989a58c38bf3c69e` |

Worker metadata reports image `rootedtogethercr-dudpd0aebzeqewa2.azurecr.io/rooted-backend:ux-migration-20261122-1`, latest and latest-ready revision both `rooted-worker--ux-migration-1122`.

The API deployed raw asset fails the pinned digest, and changing CRLF to LF in memory produces the exact pinned digest. The worker deployed raw asset already matches the pinned digest. This isolates the observed mismatch to API asset line-ending bytes; the worker asset check passes. This check alone does not assert general worker health or successful end-to-end workflow execution.
