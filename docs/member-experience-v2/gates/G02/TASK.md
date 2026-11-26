# G02 task revision 1 (immutable)
Owner: DATA / IDENTITY / SECURITY / RELEASE. Depends on G01 and resolved security/architecture decisions.
Requirements: G02.A01, G02.A02, G02.A03, G02.A04, G02.U01
Inputs: frozen REQUIREMENTS.md section; own role; applicable contracts only.
Dependencies: G01 COMPLETE; G01 recorded approval before production implementation.
Design references: directional only; none approved.
Targets: NOT ASSIGNED: ORCH must issue exact discovered file boundaries in next revision before execution.
Acceptance: each listed criterion with evidence, §10/11 checks.
Tests: one targeted unit/contract batch, one integration batch and impacted-role browser pass; one required preflight; one post-deploy smoke. Maximum two focused remediation cycles per failure. G00 documentation checks and read-only health only.
Excluded: unrelated systems, secrets, production data edits, live sends, new resources.
Handoff: ORCH; changed paths, results, limitations, commit and contract versions.
