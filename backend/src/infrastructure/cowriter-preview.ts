import { demand } from '../api/errors.js';

export const previewDatabase = 'rooted_cowriter_preview';
export const previewRole = 'gather_cowriter_preview';
export const isolatedCowriterPreview = () => process.env.ROOTED_ISOLATED_COWRITER_PREVIEW === 'true';

export function previewOwners(raw: string | undefined = process.env.ROOTED_PREVIEW_ADMIN_USER_IDS) {
  try {
    const parsed: unknown = JSON.parse(raw ?? '[]');
    const uuid = '[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}';
    const subject = new RegExp(`^entra:${uuid}:${uuid}$`);
    if (Array.isArray(parsed) && parsed.every(item => typeof item === 'string' && subject.test(item))) return new Set<string>(parsed);
  } catch { /* Missing or invalid configuration denies preview access. */ }
  return new Set<string>();
}

export function requirePreviewOwner(subject: string) {
  demand(previewOwners().has(subject), 403, 'preview_unavailable', 'This account does not have access to the evaluation preview.');
}

const authRoutes = new Set([
  '/v1/auth/login', '/v1/auth/options', '/v1/auth/callback', '/v1/auth/session', '/v1/auth/logout',
]);
export function previewRoute(route: string, method: string) {
  if (route === '/health/live' || route === '/health/ready' || authRoutes.has(route)) return 'public';
  const churchPrefix = '/v1/churches/:churchId';
  if (route === churchPrefix + '/workspace' && method === 'GET') return 'owner';
  if (route.startsWith(churchPrefix + '/cowriter-v2/') || route === churchPrefix + '/video-sources'
    || route.startsWith(churchPrefix + '/video-sources/')) return 'owner';
  return 'denied';
}

export function assertPreviewEnvironment(production: boolean) {
  if (!isolatedCowriterPreview()) return;
  if (!production || process.env.STUDY_COWRITER_V2_OWNER_PREVIEW !== 'true' || previewOwners().size !== 1) {
    throw new Error('Isolated Co-Writer preview requires production authentication and one explicit owner');
  }
  const forbidden = ['TWILIO_AUTH_TOKEN', 'ACS_EMAIL_CONNECTION_STRING', 'PCO_TOKEN_ENCRYPTION_KEY',
    'AZURE_STUDY_IMAGE_STORAGE_ACCOUNT', 'AZURE_STUDY_AUDIO_STORAGE_ACCOUNT', 'AZURE_OPENAI_API_KEY', 'OPENAI_API_KEY'];
  if (forbidden.some(name => process.env[name]) || ['STUDY_VIDEO_PUBLISH_ENABLED', 'STUDY_COWRITER_V2_PUBLICATION_ENABLED',
    'STUDY_COWRITER_V2_REVIEW_ENABLED', 'ROOTED_ENABLE_DEMO_LOGINS'].some(name => process.env[name] === 'true')) {
    throw new Error('Isolated Co-Writer preview cannot start with delivery, generic storage, publication or demo sign-in enabled');
  }
}
