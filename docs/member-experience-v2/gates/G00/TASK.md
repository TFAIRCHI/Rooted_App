# G00 task revision 1 (immutable)
Owner: DISCOVERY / ORCH / RELEASE. Read-only investigation before production changes.
Requirements: G00.A01, G00.A02, G00.A03, G00.A04, G00.A05, G00.U01
Inputs: frozen REQUIREMENTS.md section; own role; applicable contracts only.
Dependencies: None; read-only discovery.
Design references: directional only; none approved.
Targets: control documents and read-only repository/deployment evidence.
Acceptance: each listed criterion with evidence, §10/11 checks.
Tests: one targeted unit/contract batch, one integration batch and impacted-role browser pass; one required preflight; one post-deploy smoke. Maximum two focused remediation cycles per failure. G00 documentation checks and read-only health only.
Excluded: unrelated systems, secrets, production data edits, live sends, new resources.
Handoff: ORCH; changed paths, results, limitations, commit and contract versions.
