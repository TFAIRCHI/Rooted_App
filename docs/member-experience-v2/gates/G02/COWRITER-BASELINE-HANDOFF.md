# G02 COWRITER baseline repair handoff

Status: bounded repair ready for ORCH verification. Candidate remains blocked for staging; no production deployment authorized or performed.

## Cause and authority

The inherited day output variants were derived directly from the persisted content schema. Newly optional `audience`, `distribution`, and `blocks` therefore appeared in Azure strict output `properties` without appearing in `required`. Nested blocks also retained optional `quiz` and `matching`. The existing recursive strict-required test correctly caught this. ORCH reports the same defect in preserved snapshot `5a4a33f`; this repair does not attribute it to G02.

Allowed-source review found reviewed audience direction in the workflow plan and direct saving of `proposal.content` in `study-workflows.ts` (including selected-study revisions). It did not establish authority to remove audience/distribution/blocks from model output. ORCH consequently froze the capability-preserving contract: required nullable wire values for originally optional fields; normalize only explicit null at those paths to omission before existing runtime validation; preserve non-null values and reject unknown fields/nonoptional nulls. No publication or audience authority is changed.

## Owned changes

- `backend/contracts/study-workflow.ts`: distinct day wire content schemas retain audience, distribution, and blocks, requiring nullable metadata and nullable nested block quiz/matching. Requested top-level quiz/matching remain required and non-null. Manual/persisted `contentPayloadSchema` and runtime `completeDaySchema` are unchanged.
- `backend/src/integrations/study-workflow.ts`: ORCH explicitly authorized this additional bounded file. Normalize explicit null for top-level blocks/audience/distribution/quiz/matching and nested block quiz/matching only; retain unknown keys for strict rejection. Recursively constrain nullable/union schema branches so nested constants and references retain their existing provider constraints.
- `backend/tests/integrations/study-workflow.test.ts`: expand the existing strict-required regression test across all three variants. Assert non-null metadata and nested activities survive, both distribution modes validate, nullable fields become omitted, legacy optional omissions remain accepted, and unknown fields/nonoptional nulls remain rejected. Existing fake-provider test remains available; no real provider is called.

## Preservation evidence and validation

No shared payload schema edits, role/provider changes, capability stripping, generator changes, AI calls, cloud operations, or deployments. Existing required editor fields, source evidence, activity validation, and runtime unique-block checks still run through the original complete-day validator. The model wire schema excludes image attachment and scripture-reading authority as before.

Own validation: `npx eslint backend/contracts/study-workflow.ts backend/src/integrations/study-workflow.ts backend/tests/integrations/study-workflow.test.ts` passed (exit 0). ORCH owns the targeted previously failing test-file batch; not run by this agent. No broad tests repeated.

Base HEAD observed: `7bb89b8`. No commit created. Contract remains the existing study-workflow contract with this explicit nullable wire adaptation, not a shared payload version change. Limits: no manual selected-study metadata merge redesign or new authority policy; existing save behavior remains unchanged. Staging gates and remaining G02 criteria remain ORCH-owned.

ORCH follow-up: all four targeted runtime tests passed. Its final typecheck found an unchecked test fixture array index at the new block destructure. Added `assert.ok(blocks[0])` immediately before destructuring, preserving the assertions and changing no application/schema behavior. Post-remediation focused test-file ESLint passed (exit 0), and `npm run typecheck --workspace backend` passed (exit 0). COWRITER changes are frozen for ORCH final verification.
