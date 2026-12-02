import type {FastifyInstance,FastifyRequest} from 'fastify';
import {z} from 'zod';
import {authenticate,csrf} from '../auth/routes.js';
import type {config} from '../infrastructure/config.js';
import type {Database} from '../infrastructure/database.js';
import type {OpenAIConfig} from '../integrations/ai.js';
import {maxTranscriptBytes} from '../integrations/video-transcript-analysis.js';
import {cancelVideoJob,listVideoSources,queueVideoAnalysis,queueYoutubeAnalysis,registerVideoSource,removeVideoSource,retryVideoJob,updateVideoSourceRole,videoSourcesEnabled,videoTranscriptAnalysisConfigured,youtubeAnalysisConfigured,youtubeMetadataKey,type YouTubeAnalysisRuntime} from '../modules/video-sources.js';
import {videoUseAuthorized} from '../modules/video-use-policy.js';
import {demand} from './errors.js';

const id=z.uuid();
const role=z.enum(['primary','supplemental']);

export interface VideoSourceRuntime {metadataConfigured?:boolean;transcriptRuntime?:()=>OpenAIConfig;youtubeRuntime?:YouTubeAnalysisRuntime}
export async function videoSourceRoutes(app:FastifyInstance,database:Database,settings:ReturnType<typeof config>,runtime:VideoSourceRuntime={}) {
  const prefix='/v1/churches/:churchId/video-sources';
  async function context(request:FastifyRequest,write=false){
    const session=await authenticate(database,request);
    if(write)csrf(request,session,settings.appOrigin);
    return {...z.object({churchId:id,sourceId:id.optional()}).parse(request.params),session};
  }
  app.get(prefix,async request=>{
    const {churchId,session}=await context(request);
    const {studyId}=z.object({studyId:id.optional()}).strict().parse(request.query);
    if(!videoSourcesEnabled())return {enabled:false,items:[]};
    return database.transaction(churchId,session.userId,async(client,member)=>{
      const items=await listVideoSources(client,churchId,member,studyId);
      const canUseAi=member.capabilities.includes('ai:use');
      const metadataConfigured=runtime.metadataConfigured??!!youtubeMetadataKey();
      const directConfigured=metadataConfigured&&canUseAi&&youtubeAnalysisConfigured(runtime.youtubeRuntime);
      const directApproved=directConfigured&&await videoUseAuthorized(client,churchId,'direct_analysis');
      return {enabled:true,metadataConfigured,transcriptAnalysisEnabled:canUseAi&&videoTranscriptAnalysisConfigured(runtime.transcriptRuntime),youtubeAnalysisEnabled:directApproved,youtubeAnalysisRequiresApproval:directConfigured&&!directApproved,items};
    },session);
  });
  app.post(prefix,async(request,reply)=>{
    const {churchId,session}=await context(request,true);
    const input=z.object({url:z.string().min(1).max(2048),role,studyId:id.optional()}).strict().parse(request.body);
    const source=await database.transaction(churchId,session.userId,(client,member)=>registerVideoSource(client,churchId,member,input),session);
    return reply.code(202).send(source);
  });
  app.patch(`${prefix}/:sourceId`,async request=>{
    const {churchId,sourceId,session}=await context(request,true);
    const input=z.object({role}).strict().parse(request.body);
    return database.transaction(churchId,session.userId,(client,member)=>updateVideoSourceRole(client,churchId,member,sourceId!,input.role),session);
  });
  app.post(`${prefix}/:sourceId/analyze`,{bodyLimit:maxTranscriptBytes*6+1000},async(request,reply)=>{
    const {churchId,sourceId,session}=await context(request,true);
    const input=z.union([
      z.object({mode:z.literal('youtube'),rightsConfirmed:z.literal(true),reanalyze:z.literal(true).optional()}).strict(),
      z.object({mode:z.literal('transcript').optional(),transcript:z.string().min(1).max(maxTranscriptBytes),rightsConfirmed:z.literal(true)}).strict(),
    ]).parse(request.body);
    const source=await database.transaction(churchId,session.userId,(client,member)=>{
      if(input.mode==='youtube'){
        demand(runtime.metadataConfigured??!!youtubeMetadataKey(),503,'youtube_metadata_disabled','YouTube availability checking is unavailable in this environment.');
        return queueYoutubeAnalysis(client,churchId,member,sourceId!,input.rightsConfirmed,runtime.youtubeRuntime,input.reanalyze);
      }
      return queueVideoAnalysis(client,churchId,member,sourceId!,input.transcript,runtime.transcriptRuntime);
    },session);
    return reply.code(source.status==='ready'?200:202).send(source);
  });
  app.post(`${prefix}/:sourceId/cancel`,async request=>{
    const {churchId,sourceId,session}=await context(request,true);
    return database.transaction(churchId,session.userId,(client,member)=>cancelVideoJob(client,churchId,member,sourceId!),session);
  });
  app.post(`${prefix}/:sourceId/retry`,async request=>{
    const {churchId,sourceId,session}=await context(request,true);
    return database.transaction(churchId,session.userId,(client,member)=>retryVideoJob(client,churchId,member,sourceId!,runtime.youtubeRuntime),session);
  });
  app.delete(`${prefix}/:sourceId`,async request=>{
    const {churchId,sourceId,session}=await context(request,true);
    return database.transaction(churchId,session.userId,(client,member)=>removeVideoSource(client,churchId,member,sourceId!),session);
  });
}
