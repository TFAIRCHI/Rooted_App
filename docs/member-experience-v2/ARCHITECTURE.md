# Integration map — discovery only
Existing Next.js frontend proxies API to Fastify; PostgreSQL with tenant isolation, worker and existing identity/integration adapters. See DISCOVERY.md for exact paths. No V2 data model or service implementation approved. Reuse verified existing services; freeze shared auth/theme/scoring/publishing/event contracts in G02 after G01 approval.

Preview architecture selected: existing Next server route -> existing API proxy -> explicit backend MFA/subject grant -> redacted read-only report. See contracts/preview-access.md. No tenant/schema/worker/provider changes. G01 simulations must stay demo-only inside this boundary.
