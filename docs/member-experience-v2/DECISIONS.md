# Decisions

D001 — BLOCKED, owner: deployment/account owner; needed now for G00.A02/A05, G01.A06 and G02+ staging.
Evidence: deploy/azure/ci-cd-process.md defines manual Docker/Portal release; latest ux-flow-release-20261123.md records production revision, no protected preview target. No provision authorization.
Options: existing authenticated nonproduction Azure target; approved isolated authenticated path on existing hosting; explicitly approve provision/cost if neither exists.
Recommendation: reuse an existing protected nonproduction target with current authorization. Need hostname/resource, restriction mechanism, authorized deployment method and owner access verification. Deadline: before G00 release. Question issued to owner; no answer inferred.

D002 — OPEN, church owner; BRAND-01, G01/G03: approved church assets and colors not yet established. Preview may use marked synthetic assets/name wordmark and neutral background under specified default. Production must verify configuration or explicit safe fallback.
D003 — OPEN, church/content owner; G02/G05–G13: confirm church IANA timezone and Bible translation/rights. Repository values require verification; synthetic prototype KJV examples are directional, not church approval.
D004 — OPEN, privacy/church owner; G02/G05/G14/G15/G16/G17: eligibility, minors/consent, retention/deletion, moderation recipients and aggregate suppression approval. Defaults are not an approved legal policy. Existing SMS enrollment must not imply rank consent. Deadline: before dependent activation.
D005 — OPEN, ORCH: reconcile substantial existing dirty application changes and migrations 042–048 with new isolated worktree baseline before any implementation. Do not discard or silently omit working capabilities. Options: owner-approved baseline commit of existing work, or separately reviewed exact snapshot. Recommendation: evidence-backed snapshot reconciliation before G02. No production code changed here.

Approval rules: G01 requires explicit versioned owner action covering every mandatory screen/editor/game. Directional references confer no approval. New paid resources/integrations/access changes/destructive migrations require owner authorization. No additional scope authorized.

D006 — OPEN, permissions owner/SECURITY; G02/G05/G12/G13: onboarding-routes.ts roleCapabilities grants contributor publication/approval and broad administrative powers by default. Reconcile existing delegated authority against V2 contributor limits without breaking existing access. Require capability matrix and migration decision before dependent changes.

D001 update — DESTINATION AUTHORIZED by November 26 owner follow-up. Existing Azure resources and credentials may host isolated protected preview. Selected /admin/design-preview on existing Central US frontend/API after live resource inventory. No paid resources required. Original destination-authorization blocker resolved; deployment/access verification remains pending.
D007 — BLOCKED, platform access owner: repository and Azure API environment have no platform-admin registry. Candidate supports explicit stable Entra subject allowlist with MFA and no church-role implication. Owner asked which exact sign-in accounts to grant; principal assignment cannot be inferred from generic authorization. Blocks authorized-owner verification and G00.A05. Estimated additional resource cost: none; existing hosting reused.
D005 update — current application source preserved in isolated snapshot commit 5a4a33f. Main dirty tree untouched. Deployment-source parity with current runtime remains required before promotion; snapshot alone does not prove equivalence.

D007 update — RESOLVED identity assignment authorization. Owner named exact account; immutable identity independently verified against enabled customer-directory sign-in object and unique existing fresh-MFA application session. Platform-only persistent server setting selected; no church permission changes. See gates/G00/IDENTITY-ASSIGNMENT.md (fingerprint only). Deployment/access checks remain release work, not an unresolved owner decision.
