import type {FastifyRequest} from 'fastify';
import type {Database} from '../infrastructure/database.js';
import {authenticate} from './routes.js';
import {demand} from '../api/errors.js';
/** Resolve optional identity without granting a public visitor member access. */
export async function studyReader(database:Database,request:FastifyRequest,slug:string){
 let actorId='';
 try{if(request.cookies?.gather_session)actorId=(await authenticate(database,request,'member')).userId;}catch(error){
  if(![401,403].includes((error as {statusCode?:number}).statusCode??0))throw error;
 }
 if(actorId){const membership=(await database.pool.query('SELECT id FROM auth_memberships($1) WHERE slug=$2',[actorId,slug])).rows[0];if(membership)return {churchId:membership.id as string,actorId,member:true};}
 const church=(await database.pool.query('SELECT id FROM public_church($1)',[slug])).rows[0];demand(church,404,'not_found','Study not found');
 return {churchId:church.id as string,actorId:'public_visitor',member:false};
}
