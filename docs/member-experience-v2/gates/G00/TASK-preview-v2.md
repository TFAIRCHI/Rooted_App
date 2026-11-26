# Immutable G00 preview task revision 2
Owner ORCH implementation, SECURITY independent review, RELEASE deployment.
Authorization: owner November 26 protected-preview follow-up. Supersedes G00 packet read-only limit solely for isolated preview functionality.
Requirements: G00.A02/A03/A05/U01. Dependency: explicit principal assignment before owner-access verification. Contracts: contracts/preview-access.md v1. No approved visual production designs; G00 documentation shell only.
Exact ownership: backend/src/api/design-preview-routes.ts, registration in app.ts, exact continuation in auth/continuation.ts, backend/tests/unit/design-preview.test.ts; frontend/app/admin/design-preview/page.tsx, headers entry next.config.ts; initiative docs only.
Excluded: existing member rendering, church data/schema/capability changes, paid resources, worker and outbound integrations, G01 production features.
Tests: one focused preview/auth batch, current contracts/typecheck/lint/build preflight, relevant existing regressions, one deployed role/access/version smoke. Maximum two focused repair cycles.
Handoff: changed paths, command results, limitations, commit, immutable image digest, protected URL, prior revisions and verification; no completion without owner-access evidence.
