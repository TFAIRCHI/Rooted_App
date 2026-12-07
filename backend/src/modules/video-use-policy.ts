import type { PoolClient } from 'pg';
import { z } from 'zod';
import { demand } from '../api/errors.js';
import type { Membership } from '../infrastructure/database.js';
import { audit } from './editorial.js';

export const videoUseType = z.enum(['direct_analysis','publication']);
type VideoUse = z.infer<typeof videoUseType>;
export const videoUsePolicyVersion = '2026-12-02.1';
export const platformVideoUseAuthorized = () => process.env.STUDY_VIDEO_PLATFORM_APPROVAL === videoUsePolicyVersion;
const decisionContext = z.object({use:videoUseType,revision:z.number().int().min(0),policyVersion:z.literal(videoUsePolicyVersion)});
export const videoUseDecisionInput = z.discriminatedUnion('decision',[
  decisionContext.extend({decision:z.literal('authorized'),commercialConfirmed:z.literal(true),privacyConfirmed:z.literal(true)}).strict(),
  decisionContext.extend({decision:z.literal('revoked'),confirmed:z.literal(true)}).strict(),
]);
type DecisionInput = z.infer<typeof videoUseDecisionInput>;
type DecisionRow = {use_type:VideoUse;revision:number;decision:'authorized'|'revoked';policy_version:string;reviewed_at:Date};

export const canManageVideoUse = (capabilities:string[]) => capabilities.includes('policy:manage') ||
  ['settings:manage','privacy:manage'].every(capability=>capabilities.includes(capability));

export const videoUseSetupMessage = (use:VideoUse) => use==='direct_analysis'
  ? 'Your church must authorize commercial and privacy use before analyzing YouTube links. Open Settings → Integrations.'
  : 'Your church must authorize commercial and privacy use before publishing YouTube video segments. Open Settings → Integrations.';

async function latestDecision(client:PoolClient,churchId:string,use:VideoUse) {
  return (await client.query<DecisionRow>(`SELECT use_type,revision,decision,policy_version,reviewed_at
    FROM study_video_use_decisions WHERE church_id=$1 AND use_type=$2 ORDER BY revision DESC LIMIT 1`,[churchId,use])).rows[0];
}

export async function videoUseAuthorized(client:PoolClient,churchId:string,use:VideoUse,lock=false) {
  if (platformVideoUseAuthorized()) return true;
  if(lock)await client.query('SELECT pg_advisory_xact_lock_shared(hashtextextended($1,0))',[`study-video-use:${churchId}:${use}`]);
  const current=await latestDecision(client,churchId,use);
  return current?.decision==='authorized'&&current.policy_version===videoUsePolicyVersion;
}

export async function assertVideoUseAuthorized(client:PoolClient,churchId:string,use:VideoUse) {
  demand(await videoUseAuthorized(client,churchId,use,true),403,'video_use_approval_required',videoUseSetupMessage(use));
}

export async function videoUseSettings(client:PoolClient,churchId:string) {
  if (platformVideoUseAuthorized()) return { policyVersion:videoUsePolicyVersion, approvalScope:'platform', decisions:[] };
  const decisions=await Promise.all(videoUseType.options.map(async use=>{
    const current=await latestDecision(client,churchId,use);
    const status=current?.policy_version===videoUsePolicyVersion?current.decision:current?'review_required':'not_reviewed';
    return {use,status,revision:current?.revision??0,reviewedAt:current?.reviewed_at.toISOString()??null};
  }));
  return {policyVersion:videoUsePolicyVersion,approvalScope:'church',decisions};
}

export async function recordVideoUseDecision(client:PoolClient,churchId:string,member:Membership,input:DecisionInput) {
  demand(canManageVideoUse(member.capabilities),403,'video_use_policy_forbidden','Church settings and privacy authority is required to sign off on video use.');
  demand(!platformVideoUseAuthorized(),409,'video_use_platform_managed','Rooted Together has already approved analysis and publication for all churches.');
  await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`study-video-use:${churchId}:${input.use}`]);
  const current=await latestDecision(client,churchId,input.use);
  demand((current?.revision??0)===input.revision,409,'video_use_policy_changed','The authorization changed. Reload and review the latest decision.');
  const revision=input.revision+1;
  await client.query(`INSERT INTO study_video_use_decisions(church_id,use_type,revision,decision,policy_version,actor_id)
    VALUES($1,$2,$3,$4,$5,$6)`,[churchId,input.use,revision,input.decision,input.policyVersion,member.userId]);
  await audit(client,churchId,member.userId,`video_use.${input.decision}`,churchId,{use:input.use,revision,policyVersion:input.policyVersion});
  return videoUseSettings(client,churchId);
}
