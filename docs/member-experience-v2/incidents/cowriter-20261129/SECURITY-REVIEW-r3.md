# Co-Writer Azure schema repair — independent source review r3

Final source reviewed: **`1f5fa13733bb7036a0e45c4076e9fefbcc0ed3a7` — APPROVE for candidate build and required stage verification; initial HOLD resolved.** Inspected initial `8250e1d9e4be2f030fb7873d1be03b05d3d754be` against `bf8380a`, then the exact bounded correction below. No application source/test edits, test execution, build, provider request, database operation or deployment was performed by this reviewer. Only this report was written.

## Required correction — resolved

`azureWorkflowSchema` requires branches with properties and required arrays, but does not require `type:'object'`. JSON Schema ignores properties/required for primitive instances: two untyped branches carrying disjoint required mode literals both accept a string. Their oneOf rejects that string while the converted anyOf accepts it. Therefore the helper does not yet meet its stated fail-closed guarantee for unsupported unions. Require explicit object type on every branch and add an untyped-tagged-branch rejection regression. The actual current Zod distribution branches already have object type; this issue concerns the generalized proof boundary, not an observed domain-validator bypass.

The paragraph above records the initial 8250 finding. Independently inspected `8250e1d..1f5fa137`: the guard now requires `branch.type==='object'`, and a regression constructs two untyped disjoint-mode branches and requires rejection. These are the only source/test edits in the correction. The explicit object requirement plus a required discriminator with pairwise disjoint literal sets establishes mutual exclusion for the accepted branch shape; unsupported untyped branches now fail closed. Current generated object distribution wire semantics are unchanged by this correction. Parent reports the focused seven tests passed again; reviewer did not run them. **No blocker remains in inspected source.**

## Other source findings

- The two supplied synthetic provider results establish HTTP400 `invalid_json_schema` at distribution.anyOf[0] because oneOf is forbidden, followed by HTTP200 for the adapted request. The second result is intentionally incomplete at 32 output tokens: it establishes schema acceptance, not a complete study or successful owner generation. Recorded usage is 1423 input / 32 output tokens. Two-call diagnostic budget is exhausted; this review authorizes no further calls.
- Adapter clones its schema before changes. Fresh preparation uses the adapter, and submission applies it again for cached pre-fix schemas. The submission path changes only the wire schema, preserves the existing prepared request/input, and does not write back an owner's saved plan, content, dates or source.
- Proposed oneOf-to-anyOf conversion checks a shared required discriminator and disjoint finite literal value sets, rejects conflicting preexisting anyOf, and rejects unsupported overlap. Const normalization rejects incompatible enum intersections. Existing date canonicalization behavior is retained. Subject to the object-type correction above, current generated distribution branches remain mutually exclusive.
- Existing complete-day and plan domain parsing, unknown-field rejection, date/source/reference/evidence validation, required requested quiz/matching checks, KJV digest, excerpt handling and provenance controls are unchanged. Queueing/claims, database schema, approval/publication, environment, authentication/session and provider credentials are outside this diff.
- Existing provider endpoint, authentication headers, timeout, store=false, tools=[], output limits, response parsing and usage bounds are unchanged. Fresh request reservation measures the adapted schema. Cached submissions retain their original limits/reservations; oneOf and anyOf keyword lengths are equal for the actual compatibility conversion. No automatic retry or larger budget is introduced.
- Test fixture now rejects nested oneOf so the earlier fixture false positive cannot recur. Existing workflow-runtime requires explicit test mode, E2E gate, external services disabled and loopback app origin before selecting that fixture. The new test-only rejection does not change production transport behavior or expose response bodies, keys, sessions or user content.
- Inspected tests cover all draft variants, source-schema immutability/idempotence, unsupported overlaps/conflicting schema keywords, cached submission input preservation and fixture rejection. Parent-reported seven passes/typecheck remain parent evidence; this reviewer did not execute them.

Initial inspected on-disk SHA-256 values:

| File | SHA-256 |
| --- | --- |
| `backend/src/integrations/study-workflow.ts` | `afcfdbb8bd8591720d954fc77ef2551a35576aec661a321ec077087c0b389944` |
| `backend/src/testing/workflow-model.ts` | `8a97b4dd10e005bfe9d2c40a8cfc4679549528af072a6e3e6044c56c30d604de` |
| `backend/tests/integrations/study-workflow.test.ts` | `e2618caccb6dd0772b6f15bf899092966684fe9372e278f463dad89e6ac4dda5` |

Final approved on-disk SHA-256 values for source freeze `1f5fa137`:

| File | SHA-256 |
| --- | --- |
| `backend/src/integrations/study-workflow.ts` | `c906c112b7ceec8b83d8867eb61d975f064da10bfb8cc64245fbf7d2aae39317` |
| `backend/src/testing/workflow-model.ts` | `8a97b4dd10e005bfe9d2c40a8cfc4679549528af072a6e3e6044c56c30d604de` |
| `backend/tests/integrations/study-workflow.test.ts` | `8d4e34625044d2223c7b270e7264bba717b9a8ae653738ab5554d8ef7447a841` |

Exact new image identity, stage verification and same-image API/worker promotion remain RELEASE/QA/ORCH responsibilities; no built artifact or deployment yet has approval from this report. The superseded 8250 candidate must not substitute for the final reviewed source. Existing owner run and enabled-homepage/publication state must be preserved. Actual owner retry and G03 incident-dependent acceptance remain pending; no G04 implementation is approved.
