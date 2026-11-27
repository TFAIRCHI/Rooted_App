# Integration map — discovery only
Existing Next.js frontend proxies API to Fastify; PostgreSQL with tenant isolation, worker and existing identity/integration adapters. See DISCOVERY.md for exact paths. No V2 data model or service implementation approved. Reuse verified existing services; freeze shared auth/theme/scoring/publishing/event contracts in G02 after G01 approval.

Preview architecture selected: existing Next server route -> existing API proxy -> explicit backend MFA/subject grant -> redacted read-only report. See contracts/preview-access.md. No tenant/schema/worker/provider changes. G01 simulations must stay demo-only inside this boundary.

G01.1 owner approval is recorded in design/APPROVAL-G01.1.md, preserving the immutable original manifest. G01.2 applies the owner-directed simple language and one-task screens through the same authorization boundary. All records, games, editors, scheduling and AI interactions in this preview are isolated demonstrations.

G02 investigation: gates/G02/DISCOVERY-FOUNDATION.md and CONTRACT-REVIEW.md establish existing tenantRoutes, forced RLS, exact-version approval, idempotent commands and contract generation as reuse points. No separate hosted staging environment is verified; the production preview route is not a schema staging boundary. D010 must resolve the staging target/equivalent before foundation promotion. New features remain disabled; privacy, ranking consent and existing contributor authority are not silently redefined.
