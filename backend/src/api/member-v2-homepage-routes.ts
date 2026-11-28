import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { authenticate, csrf } from '../auth/routes.js';
import type { Database, Membership } from '../infrastructure/database.js';
import type { PoolClient } from 'pg';
import type { config } from '../infrastructure/config.js';
import { demand } from './errors.js';
import { idempotentCommand, type CommandResult } from './commands.js';
import { processLogo } from '../modules/theme.js';
import { audit } from '../modules/editorial.js';
import * as H from '../modules/member-v2-homepage.js';
import { homepageLogoV1Schema } from '../../contracts/member-v2-homepage.js';

export async function memberV2HomepageRoutes(app:FastifyInstance,database:Database,settings:ReturnType<typeof config>){
 const base='/v1/churches/:churchId/member-v2/homepage';
 type Context={client:PoolClient;churchId:string;member:Membership;request:FastifyRequest};
 const params=(request:FastifyRequest)=>z.object({churchId:z.uuid().toLowerCase()}).parse(request.params);
 const etag=(request:FastifyRequest)=>typeof request.headers['if-match']==='string'?request.headers['if-match']:undefined;
 function get(path:string,action:(c:Context)=>Promise<unknown>,access=false){app.get(base+path,async(request,reply)=>{const session=await authenticate(database,request,'contributor');const {churchId}=params(request);reply.header('Cache-Control','no-store');return database.transaction(churchId,session.userId,async(client,member)=>{const authority=await H.installHomepageAuthority(client,churchId,member,settings);if(access)return authority;H.requireHomepageAuthority(member);const result=await action({client,churchId,member,request});if(result&&typeof result==='object'&&'etag' in result)reply.header('ETag',String(result.etag));return result;},session);});}
 function command(path:string,action:(c:Context)=>Promise<CommandResult>,publish=false,method:'POST'|'PUT'='POST'){app.route({method,url:base+path,handler:async(request,reply)=>{const session=await authenticate(database,request,'contributor');csrf(request,session,settings.appOrigin);const {churchId}=params(request);const result=await database.transaction(churchId,session.userId,async(client,member)=>{await H.installHomepageAuthority(client,churchId,member,settings);H.requireHomepageAuthority(member,publish);return idempotentCommand(client,request,churchId,session.userId,()=>action({client,churchId,member,request}),async()=>{await H.installHomepageAuthority(client,churchId,member,settings);H.requireHomepageAuthority(member,publish);});},session);reply.header('Cache-Control','no-store');if(result.etag)reply.header('ETag',result.etag);return reply.code(result.status).send(result.body);}});}
 get('/access',async()=>null,true);
 get('',c=>H.readHomepageDraft(c.client,c.churchId,c.member));
 get('/history',c=>H.homepageHistory(c.client,c.churchId,c.member,c.request.query));
 command('/draft',async c=>{const body=await H.saveHomepageDraft(c.client,c.churchId,c.member,settings,c.request.body,etag(c.request));return {status:201,body,etag:body.etag};},false,'PUT');
 command('/preview',async c=>({status:200,body:await H.previewHomepage(c.client,c.churchId,c.member,c.request.body,etag(c.request))}));
 command('/review-requests',async c=>({status:200,body:await H.reviewHomepage(c.client,c.churchId,c.member,settings,c.request.body,etag(c.request),true)}));
 command('/reviews',async c=>({status:201,body:await H.reviewHomepage(c.client,c.churchId,c.member,settings,c.request.body,etag(c.request))}),true);
 command('/publish',async c=>{const body=await H.publishHomepage(c.client,c.churchId,c.member,settings,c.request.body,etag(c.request));return {status:201,body,etag:body.etag};},true);
 command('/restore',async c=>{const body=await H.restoreHomepage(c.client,c.churchId,c.member,settings,c.request.body,etag(c.request));return {status:201,body,etag:body.etag};},true);
 app.post(base+'/assets/logo',async(request,reply)=>{
  const session=await authenticate(database,request,'contributor');csrf(request,session,settings.appOrigin);const {churchId}=params(request);
  await database.transaction(churchId,session.userId,async(client,member)=>{await H.installHomepageAuthority(client,churchId,member,settings);H.requireHomepageAuthority(member);},session);
  const file=await request.file({limits:{fileSize:5_000_000,files:1,fields:0}});demand(file,422,'invalid_logo','Choose a PNG, JPEG or WebP logo');demand(['image/png','image/jpeg','image/webp'].includes(file.mimetype),422,'invalid_logo','Unsupported logo type');const bytes=await file.toBuffer();demand(!file.file.truncated,422,'invalid_logo','Logo exceeds 5 MB');const processed=await processLogo(bytes);
  // Actual byte digest and MIME replace the multipart body before the standard replay hash is computed.
  request.body={sha256:processed.sha256,mimeType:file.mimetype};
  const result=await database.transaction(churchId,session.userId,async(client,member)=>{await H.installHomepageAuthority(client,churchId,member,settings);H.requireHomepageAuthority(member);return idempotentCommand(client,request,churchId,session.userId,async()=>{
   const found=(await client.query('SELECT id,palette_candidates FROM theme_assets WHERE church_id=$1 AND sha256=$2',[churchId,processed.sha256])).rows[0];
   if(!found)await client.query('INSERT INTO theme_assets(church_id,id,original_name,mime_type,sha256,width,height,mark_bytes,lockup_bytes,preview_bytes,palette_candidates,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',[churchId,processed.id,'processed-logo',file.mimetype,processed.sha256,processed.width,processed.height,processed.mark,processed.lockup,processed.preview,JSON.stringify(processed.paletteCandidates),session.userId]);
   await audit(client,churchId,session.userId,'member-v2.homepage-logo-staged',found?.id??processed.id,{sha256:processed.sha256});
   return {status:201,body:homepageLogoV1Schema.parse({schemaVersion:1,assetId:found?.id??processed.id,paletteCandidates:found?.palette_candidates??processed.paletteCandidates,suggestedTokens:processed.tokens})};
  },async()=>{await H.installHomepageAuthority(client,churchId,member,settings);H.requireHomepageAuthority(member);});},session);return reply.header('Cache-Control','no-store').code(result.status).send(result.body);
 });
 app.get(base+'/assets/:id/:variant',async(request,reply)=>{const session=await authenticate(database,request,'contributor');const p=z.object({churchId:z.uuid(),id:z.uuid(),variant:z.enum(['mark','lockup','preview'])}).parse(request.params);const row=await database.transaction(p.churchId,session.userId,async(client,member)=>{await H.installHomepageAuthority(client,p.churchId,member,settings);H.requireHomepageAuthority(member);return (await client.query(`SELECT ${p.variant==='mark'?'mark_bytes':p.variant==='lockup'?'lockup_bytes':'preview_bytes'} AS bytes FROM theme_assets WHERE church_id=$1 AND id=$2`,[p.churchId,p.id])).rows[0];},session);demand(row,404,'not_found','Logo not found');return reply.type(p.variant==='preview'?'image/webp':'image/png').header('Cache-Control','private, no-store').header('Content-Disposition','inline').send(row.bytes);});
 app.get('/v1/public/churches/:slug/member-v2/homepage',async(request,reply)=>{const {slug}=z.object({slug:z.string().min(1).max(100)}).parse(request.params);const lookup=await database.pool.query('SELECT id FROM public_church($1)',[slug]);demand(lookup.rowCount,404,'not_found','Church not found');const client=await database.pool.connect();try{await client.query('BEGIN');await client.query("SELECT set_config('app.church_id',$1,true),set_config('app.permissions','[]',true)",[lookup.rows[0].id]);const church=(await client.query('SELECT id,slug,name,time_zone FROM churches WHERE id=$1',[lookup.rows[0].id])).rows[0];demand(church,404,'not_found','Church not found');const body=await H.publicHomepage(client,church,settings);await client.query('COMMIT');return reply.header('Cache-Control','no-store').send(body);}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}});
}


