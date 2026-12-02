import { z } from 'zod';
import { contentPayloadSchema, studyTextBlockSchema } from './payloads.js';

export const directionSchema = z.object({
  audience: z.string().trim().min(1).max(500), takeaway: z.string().trim().min(1).max(1000),
  depth: z.string().trim().min(1).max(300), translation: z.string().trim().min(1).max(200),
  illustrations: z.string().max(1000), application: z.string().trim().min(1).max(1000),
}).strict();
export const dayPlanSchema = z.object({
  date: z.iso.date(), title: z.string().trim().min(1).max(500), objective: z.string().trim().min(1).max(1000),
  theme: z.string().trim().min(1).max(1000), references: z.array(z.string().trim().min(1).max(100)).min(1).max(10),
}).strict();
export const workflowPlanSchema = z.object({
  theme: z.string().trim().min(1).max(1000), progression: z.string().trim().min(1).max(1500),
  weekStart: z.iso.date(), direction: directionSchema, days: z.array(dayPlanSchema).min(1).max(21),
  questions: z.array(z.string().min(1).max(500)).max(3), assumptions: z.array(z.string().min(1).max(500)).max(10),
}).strict();
export const completeDaySchema = z.object({
  date: z.iso.date(), content: contentPayloadSchema.omit({scriptureReading:true}),
  evidence: z.array(z.object({ field: z.enum(['title','references','body','reflection','discussionQuestion','application','outboundPreview']), sourceId: z.string().uuid(), spanId: z.literal('outline') }).strict()).min(7).max(21),
  warnings: z.array(z.string().min(1).max(500)).max(10),
}).strict();
// Azure strict output requires every property, using null for optional values.
// Keep the persisted/manual payload and completeDaySchema optional-field contract intact.
const draftBlockSchema = studyTextBlockSchema.extend({
  quiz:contentPayloadSchema.shape.quiz.unwrap().nullable(),
  matching:contentPayloadSchema.shape.matching.unwrap().nullable(),
});
const draftContentSchema = contentPayloadSchema.omit({scriptureReading:true,image:true}).extend({
  blocks:z.array(draftBlockSchema).max(100).nullable(),
  audience:contentPayloadSchema.shape.audience.unwrap().nullable(),
  distribution:contentPayloadSchema.shape.distribution.unwrap().nullable(),
});
export const completeDayWithoutQuizSchema = completeDaySchema.extend({content:draftContentSchema.omit({quiz:true,matching:true})});
export const completeDayWithQuizSchema = completeDaySchema.extend({content:draftContentSchema.omit({matching:true}).required({quiz:true})});
export const completeDayWithMatchingSchema = completeDaySchema.extend({content:draftContentSchema.omit({quiz:true}).required({matching:true})});
export type WorkflowPlan = z.infer<typeof workflowPlanSchema>;
export type CompleteDay = z.infer<typeof completeDaySchema>;
export type WorkflowState = 'plan_queued'|'planning'|'direction_review'|'awaiting_generation_confirmation'|'queued'|'generating'|'paused_conflict'|'failed'|'canceled'|'drafts_saved'|'partially_completed'|'erased';
export interface WorkflowSummary {
  videoSourceIds?:string[];
  conversationSource: boolean; sourceReviewed: boolean;
  sequential: boolean; intentConfirmed: boolean;
  id: string; state: WorkflowState; version: number; sourceHash: string; profileHash: string; planHash:string|null;
  selectedStudyId: string|null;
  seriesId: string | null; createNewSeries:boolean; assigneeId: string; localTime: string; timeZone: string; plan: WorkflowPlan | null;
  sourceId: string; sourceText: string; selectedSourceExcerpt: string|null; messages: {role:'user'|'assistant';text:string}[];
  jobs: {id:string;kind:string;date:string|null;state:string;error:string|null;usage:{inputTokens:number;outputTokens:number}|null}[];
  mapping: {date:string;slotId:string;planId:string;contentId:string;revisionId:string}[];
  tokensUsed: number; tokensReserved: number; attempts: number; error: string|null; expiresAt:string;
  managerPlan?: {intent:string;desiredEndState:string;tasks:{id:string;action:string;dependsOn:string[];targetId:string|null;date:string|null}[];assumptions:string[]}|null;
  managerLedger?: {rounds:number;stalls:number;completed:string[];canceled?:string[];failed?:{taskId:string;code:string}[];artifacts?:{taskId:string;artifactId:string}[];synthesis?:{status:'pending'|'completed'|'partially_completed'|'canceled';completed:string[];failed:string[];canceled:string[];pending:string[];artifactCount:number}};
  orchestration: {id:string;role:'research'|'theology'|'curriculum'|'visual'|'activities'|'publishing'|'calendar'|'memory';label:string;state:'queued'|'running'|'waiting_for_approval'|'completed'|'failed'|'canceled'|'partially_completed';dependsOn:string[];artifactIds:string[];errorCode:string|null;revision:number}[];
  reviews: {id:string;date:string;contentId:string;revisionId:string;checks:{code:string;passed:boolean}[];warningCount:number;humanReviewRequired:boolean}[];
  publicationReadiness: {contentId:string;revisionId:string;etag:string|null;status:string;missingFields:string[];reviewRequestId:string|null;approvalId:string|null;checksCurrent:boolean}[];
}
