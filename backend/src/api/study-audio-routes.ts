import { studyReader } from "../auth/study-reader.js";
import { createHash } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import type { Database } from '../infrastructure/database.js';
import { demand } from './errors.js';
import { publishedStudies } from './core-routes.js';
import { narrationProfile, narrationSsml, narrationVoice, AzureStudyNarrator, speechSettings, type Narrator } from '../integrations/study-speech.js';
import { AzureStudyAudioStore, type AudioStore } from '../integrations/study-audio-storage.js';
import { memoryVerseText } from '../../contracts/study-memory-verses.js';
import { studyNarrationSteps, studyNarrationText } from '../../contracts/study-narration.js';

const hash=(value:Buffer|string)=>createHash('sha256').update(value).digest('hex');
export async function studyAudioRoutes(app:FastifyInstance,database:Database,narrator:Narrator=new AzureStudyNarrator(),store:AudioStore=new AzureStudyAudioStore()){
  app.get('/v1/public/churches/:slug/studies/:id/audio',async(request,reply)=>{
    const input=z.object({slug:z.string().min(1).max(100),id:z.string().uuid()}).parse(request.params);
    const { part } = z.object({ part: z.coerce.number().int().min(0).max(200).optional() }).parse(request.query);
    const reader=await studyReader(database,request,input.slug);const churchId=reader.churchId;
    async function transaction<T>(action:(client:PoolClient)=>Promise<T>){
      const client=await database.pool.connect();
      try{await client.query('BEGIN');await client.query("SELECT set_config('app.church_id',$1,true),set_config('app.user_id',$2,true)",[churchId,reader.actorId]);const result=await action(client);await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
    }
    const study=await transaction(async client=>{
      demand(reader.member||(await client.query('SELECT public_read_enabled FROM churches WHERE id=$1',[churchId])).rows[0]?.public_read_enabled,404,'not_found','Study not found');
      return (await publishedStudies(client,churchId,input.id))[0];
    });
    demand(study,404,'not_found','Study not found');
    const step = part === undefined ? undefined : studyNarrationSteps(study.payload,
      block => memoryVerseText(block.text, study.memoryVerses ?? {}, block.title))[part];
    demand(part === undefined || step?.kind === "audio", 404, "not_found", "Narration section not found");
    const text = step?.kind === "audio" ? step.text : studyNarrationText(study.payload);
    narrationSsml(text);
    const digest=hash(`${narrationProfile}:${input.id}:${narrationVoice}:${text}`),blobKey=`${churchId}/${digest}.mp3`;
    const entry=await transaction(async client=>{
      await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[`narration:${churchId}`]);
      const existing=(await client.query('SELECT * FROM study_narrations WHERE church_id=$1 AND publication_id=$2 AND content_hash=$3',[churchId,input.id,digest])).rows[0];
      if(existing?.state==='ready')return {cached:true,sha256:existing.sha256 as string};
      demand(!existing||new Date(existing.lease_until).getTime()<Date.now(),429,'audio_preparing','Audio is being prepared. Please try again in a moment.');
      demand(!existing||existing.attempts<3,503,'audio_unavailable','Audio is temporarily unavailable. Please read the study below.');
      speechSettings();
      const month=new Date().toISOString().slice(0,7);
      const limit=Number(process.env.STUDY_SPEECH_MONTHLY_CHARACTERS??250000);
      demand(Number.isSafeInteger(limit)&&limit>=8000&&limit<=10000000,503,'speech_budget_configuration','Audio is temporarily unavailable.');
      const used=Number((await client.query('SELECT COALESCE(sum(reserved_characters),0) AS total FROM study_narrations WHERE church_id=$1 AND budget_month=$2',[churchId,month])).rows[0].total);
      demand(used+text.length<=limit,429,'speech_monthly_limit','The church’s audio preparation allowance has been reached. Existing audio and the full text remain available.');
      await client.query(`INSERT INTO study_narrations(church_id,publication_id,content_hash,voice,state,characters,reserved_characters,budget_month,blob_key,lease_until)
        VALUES($1,$2,$3,$4,'generating',$5,$5,$6,$7,now()+interval '2 minutes')
        ON CONFLICT(church_id,publication_id,content_hash) DO UPDATE SET state='generating',attempts=study_narrations.attempts+1,
        reserved_characters=CASE WHEN study_narrations.budget_month=$6 THEN study_narrations.reserved_characters+$5 ELSE $5 END,budget_month=$6,lease_until=now()+interval '2 minutes'`,[churchId,input.id,digest,narrationVoice,text.length,month,blobKey]);
      return {cached:false,sha256:''};
    });
    let bytes:Buffer;
    if(entry.cached){bytes=await store.get(blobKey);demand(hash(bytes)===entry.sha256,502,'audio_integrity','Audio could not be loaded.');}
    else{
      try{
        bytes=await narrator.synthesize(text);await store.put(blobKey,bytes);
        await transaction(async client=>{await client.query("UPDATE study_narrations SET state='ready',sha256=$4 WHERE church_id=$1 AND publication_id=$2 AND content_hash=$3",[churchId,input.id,digest,hash(bytes)]);});
      }catch{
        await transaction(async client=>{await client.query("UPDATE study_narrations SET state='failed',lease_until=now()+interval '1 minute' WHERE church_id=$1 AND publication_id=$2 AND content_hash=$3",[churchId,input.id,digest]);});
        demand(false,503,'audio_unavailable','Audio could not be prepared. Please try again shortly.');
      }
    }
    demand(await transaction(async client=>Boolean(reader.member||(await client.query('SELECT public_read_enabled FROM churches WHERE id=$1',[churchId])).rows[0]?.public_read_enabled)&&(await publishedStudies(client,churchId,input.id)).length>0),404,'not_found','Study not found');
    reply.type('audio/mpeg').header('Cache-Control','no-store').header('Accept-Ranges','bytes').header('Content-Disposition','inline');
    if(request.headers.range){
      const match=/^bytes=(\d*)-(\d*)$/.exec(request.headers.range);
      if(!match||(!match[1]&&!match[2]))return reply.code(416).header('Content-Range',`bytes */${bytes!.length}`).send();
      const start=match[1]?Number(match[1]):Math.max(0,bytes!.length-Number(match[2]));
      const end=match[1]&&match[2]?Math.min(Number(match[2]),bytes!.length-1):bytes!.length-1;
      if(start>end||start>=bytes!.length)return reply.code(416).header('Content-Range',`bytes */${bytes!.length}`).send();
      return reply.code(206).header('Content-Range',`bytes ${start}-${end}/${bytes!.length}`).send(bytes!.subarray(start,end+1));
    }
    return reply.send(bytes!);
  });
}
