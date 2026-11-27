import type { FastifyInstance } from 'fastify';
import type { Database } from '../infrastructure/database.js';
import { authenticate } from '../auth/routes.js';
import { demand } from './errors.js';

// Server-only, explicit platform grants. Church capabilities never imply access.
export function previewAdministrators(raw: string | undefined): ReadonlySet<string> {
  try {
    const ids: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(ids) || !ids.every(id => typeof id === 'string' && /^entra:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id))) return new Set();
    return new Set(ids);
  } catch { return new Set(); }
}

export function designPreviewRoutes(app: FastifyInstance, database: Database) {
  const administrators = previewAdministrators(process.env.ROOTED_PREVIEW_ADMIN_USER_IDS);
  app.get('/v1/admin/design-preview', async (request, reply) => {
    const session = await authenticate(database, request, 'contributor');
    demand(administrators.has(session.userId), 403, 'preview_forbidden', 'Development preview access requires an explicit platform administrator grant');
    reply.header('Cache-Control', 'private, no-store');
    reply.header('X-Robots-Tag', 'noindex, nofollow, noarchive');
    return {
      version: 'g01-preview-2', title: 'Development Preview Center', gate: 'G01',
      verifiedImplementationPercent: 14, deployedCompletionPercent: 14,
      deploymentState: 'G00 and G01 complete; G01.2 owner-directed simplification',
      summary: 'G01.1 approved. G01.2 simplifies wording and separates tasks. Existing church member functionality is preserved.',
      safeguards: ['Explicit platform identity and fresh MFA required', 'Isolated sample data only', 'No church records, scores, schedules or notification writes'],
      findings: ['Existing tenant isolation, studies, publishing, audio and Co-Writer will be reused.', 'Six independent games and matching editors are available as simulations.', 'Church administration does not grant access to this preview center.'],
      next: 'Shared foundations; resolve the isolated staging destination before foundation promotion.',
      designStatus: 'G01.1 approved; G01.2 implements the requested wording and task-layout refinement.',
    };
  });
}
