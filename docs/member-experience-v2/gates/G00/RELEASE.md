# G00 preview candidate — not deployed
Version: v2-g00-preview-20261126-1; protected route /admin/design-preview.
Target: existing rooted-frontend-centralus and rooted-api, Central US. Approval: November 26 owner authorization for isolated authenticated preview; platform principal assignment pending D007.
Artifact local IDs and successful checks: EVIDENCE-preview-v2.md. Registry digest/run/rollout timestamps/owner access: not available; deployment not executed.
No schema, worker, provider, tenant flag or member route changes. Access allowlist remains unconfigured and fails closed. No fake preview URL success asserted.
Rollback plan: preserve accepted API ux-migration-20261122-1 and frontend ux-flow-20261123-2, worker unchanged. Restore compatible images and remove preview-only env config if required; verify prior health/reader/auth routes.
Next: resolve exact authorized account identity, complete applicable integration/browser preflight, commit candidate, push immutable images, deploy API/frontend with explicit grant via existing authorized mechanism; verify correct and forbidden roles, version, health and existing reader. G00 remains BLOCKED; G01 dependent gate not started.
