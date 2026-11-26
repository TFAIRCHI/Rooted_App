# DISCOVERY
Purpose: Repository and Azure/deployment investigation
Deliverable: Evidence-based inventory, dependency map, release/rollback map
Allowed inputs: own immutable task revision, applicable requirements, versioned contracts and relevant source. Game roles receive only own game packet, shared game contract, tokens and applicable identity/scoring APIs.
File ownership: docs/member-experience-v2/gates/G00/** and DISCOVERY.md (discovery evidence only).
Exclusions: no unrelated files; no other game specifications; no unilateral scoring/auth/theme/publishing changes; no overlapping migrations; no secret outputs.
Escalation: numbered DECISIONS entry for unresolved behavior/privacy/cost/contract decisions; block affected criterion; owner-only approvals per §1.1.
Test budget: §10.1 one targeted batch, one integration/browser pass, one required preflight, one post-deploy pass; two focused repairs maximum.
Output contract: evidence against acceptance IDs; accurate pass/fail/not-run.
Handoff: HANDOFF.md with changed files, commands/results, limitations, remaining work, commit and contract version, returned to ORCH.
