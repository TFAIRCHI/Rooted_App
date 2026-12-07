import type { FastifyInstance } from 'fastify';
import type { Database } from '../infrastructure/database.js';
import type { config } from '../infrastructure/config.js';
import { canManageVideoUse, platformVideoUseAuthorized, recordVideoUseDecision, videoUseDecisionInput, videoUseSettings } from '../modules/video-use-policy.js';
import { demand } from './errors.js';
import { tenantRoutes } from './tenant-boundary.js';

export function videoUsePolicyRoutes(app:FastifyInstance,database:Database,settings:ReturnType<typeof config>) {
  const routes=tenantRoutes(app,database,settings);
  const path='/study-video-policy';
  routes.get(path,async ({client,member,churchId})=>{
    demand(platformVideoUseAuthorized() || canManageVideoUse(member.capabilities),403,'video_use_policy_forbidden','Church settings and privacy authority is required to review video use.');
    return videoUseSettings(client,churchId);
  });
  routes.command(path,async ({client,member,churchId,request})=>({
    status:200,body:await recordVideoUseDecision(client,churchId,member,videoUseDecisionInput.parse(request.body)),
  }));
}
