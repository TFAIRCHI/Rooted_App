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
