import { memberV2HomepageRoutes } from './api/member-v2-homepage-routes.js';
import { designPreviewRoutes } from './api/design-preview-routes.js';
import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import { ZodError } from 'zod';
import { Database } from './infrastructure/database.js';
import { config } from './infrastructure/config.js';
import { authenticate, authRoutes } from './auth/routes.js';
import { coreRoutes } from './api/core-routes.js';
import { registerProviderRoutes } from './api/provider-routes.js';
import { communityRoutes } from './api/community-routes.js';
import { publicCommunityRoutes } from './api/public-community-routes.js';
import { publicSmsRoutes } from './api/public-sms-routes.js';
import { onboardingRoutes } from './api/onboarding-routes.js';
import { emailInvitationRoutes } from './api/email-invitation-routes.js';
import { privacyRoutes } from './api/privacy-routes.js';
import { themeRoutes } from './api/theme-routes.js';
import { dashboardRoutes } from './api/dashboard-routes.js';
import { peopleRoutes } from './api/people-routes.js';
import { studyAdaptationRoutes } from './api/study-adaptation-routes.js';
import { cowriterV2Routes } from './api/cowriter-v2-routes.js';
import type { DecisionModel } from './modules/cowriter-v2-orchestrator.js';
import type { ConversationTranscriber } from './modules/cowriter-v2-audio.js';
import { cowriterRoutes } from './api/cowriter-routes.js';
import { studyWorkflowRoutes } from './api/study-workflow-routes.js';
import { studyImageRoutes } from './api/study-image-routes.js';
import { studyAudioRoutes } from './api/study-audio-routes.js';
import { videoSourceRoutes, type VideoSourceRuntime } from './api/video-source-routes.js';
import { videoUsePolicyRoutes } from './api/video-use-policy-routes.js';
import type { WorkflowRuntime } from './modules/study-workflows.js';
import { assertPreviewEnvironment, isolatedCowriterPreview, previewRoute, requirePreviewOwner } from './infrastructure/cowriter-preview.js';
import { demand } from './api/errors.js';

export interface AppOptions { database?: Database; settings?: ReturnType<typeof config>; clock?: () => Date; videoSourcesRuntime?: VideoSourceRuntime; workflowRuntime?: WorkflowRuntime; cowriterV2Model?: DecisionModel; cowriterV2Audio?: () => ConversationTranscriber | undefined }

export async function buildApp(options: AppOptions = {}) {
  const settings = options.settings ?? config();
  assertPreviewEnvironment(settings.production);
  const database = options.database ?? new Database(settings.databaseUrl);
  await database.assertRuntime();
  const app = Fastify({logger:{level:process.env.LOG_LEVEL ?? 'warn',redact:['req.headers.authorization','req.headers.cookie','res.headers.set-cookie','body']},bodyLimit:6*1024*1024});
  await app.register(cookie);
  await app.register(multipart, { limits: { files: 1, fileSize: 5_000_000, parts: 2 } });
  if (isolatedCowriterPreview()) app.addHook('preHandler', async request => {
    const access = previewRoute(request.routeOptions.url ?? '', request.method);
    demand(access !== 'denied', 404, 'preview_route_unavailable', 'That destination is unavailable in the evaluation preview.');
    if (access === 'owner') requirePreviewOwner((await authenticate(database, request)).userId);
  });
  app.addHook('onSend',async (_request,reply,payload) => {
    const eventStream=String(reply.getHeader('Content-Type')).startsWith('text/event-stream');
    reply.header('Cache-Control',eventStream?'no-store, no-transform':'no-store');
    reply.header('X-Content-Type-Options','nosniff');
    return payload;
  });
  app.setErrorHandler((error,request,reply) => {
    const failure = error as Error & {statusCode?:number;code?:string;details?:Record<string,unknown>};
    const status = error instanceof ZodError ? 422 : failure.statusCode ?? (failure.code==='23505'?409:failure.code==='23503'?422:500);
    if(status>=500)request.log.error({err:error,requestId:request.id,code:failure.code??'internal_error'},'Application request failed');
    if (failure.details?.etag) reply.header('ETag',failure.details.etag);
    return reply.code(status).send({code:error instanceof ZodError?'validation_error':status===500?'internal_error':failure.code ?? 'request_failed',message:status===500?'The request could not be completed':failure.message,requestId:request.id,...(failure.details?{details:failure.details}: {})});
  });
  app.get('/health/live',async()=>({status:'ok'}));
  app.get('/health/ready',async()=>{await database.assertSchema();return {status:'ok',database:'connected',schema:'current',tenantIsolation:'enforced'};});
  await authRoutes(app,database,settings);
  await coreRoutes(app,database,settings,options.clock ?? (()=>new Date()));
  await registerProviderRoutes(app,database,settings);
  await cowriterRoutes(app,database,settings);
  designPreviewRoutes(app,database);
  cowriterV2Routes(app,database,settings,options.cowriterV2Model,options.workflowRuntime,options.cowriterV2Audio);
  await studyWorkflowRoutes(app,database,settings,options.clock ?? (()=>new Date()),options.workflowRuntime);
  await studyImageRoutes(app,database,settings);
  await studyAudioRoutes(app,database);
  await videoSourceRoutes(app,database,settings,options.videoSourcesRuntime);
  videoUsePolicyRoutes(app,database,settings);
  await communityRoutes(app,database,settings);
  await publicCommunityRoutes(app,database,settings);
  await publicSmsRoutes(app,database,settings);
  await onboardingRoutes(app,database,settings);
  emailInvitationRoutes(app,database,settings);
  await privacyRoutes(app,database,settings);
  await themeRoutes(app,database,settings);
  await dashboardRoutes(app,database,settings,options.clock ?? (()=>new Date()));
  await peopleRoutes(app,database,settings);
  await studyAdaptationRoutes(app,database,settings);
  await memberV2HomepageRoutes(app,database,settings);
  app.addHook('onClose',async()=>{if(!options.database) await database.close();});
  return app;
}
