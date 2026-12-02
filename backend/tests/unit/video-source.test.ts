import assert from 'node:assert/strict';
import {test} from 'node:test';
import {extractYoutubeUrls,lookupYoutubeVideo,normalizeYoutubeUrl} from '../../src/integrations/youtube-source.js';
import {AzureTranscriptAnalysisProvider,parseTimestampedTranscript,validateVideoCandidates} from '../../src/integrations/video-transcript-analysis.js';

const id='Abcdefg-123';
const transcript='WEBVTT\n\n00:00:01.300 --> 00:00:14.800\nJohn 15:4 invites us to abide.\n\n00:00:14.800 --> 00:00:36.500\nDepend on Christ as the branch depends on the vine.';
const analysis={themes:['Abiding'],summary:'The speaker explains abiding in Christ.',candidates:[{firstCueId:1,lastCueId:2,evidenceCueIds:[1,2],title:'Abide in Christ',summary:'A branch depends on the vine.',rationale:'The illustration develops the biblical image.',contextFlags:[],contextComplete:true,spokenScriptureReferences:['John 15:4','Psalm 23:1'],inferredScriptureReferences:['John 15:5']}]};

test('normalizes allowed URLs without accepting an arbitrary origin or ambiguous identifier',()=>{
  const good=[`https://www.youtube.com/watch?v=${id}&t=20`, `https://youtu.be/${id}?t=20`, `https://www.youtube-nocookie.com/embed/${id}?start=20`, `https://m.youtube.com/shorts/${id}`];
  assert.deepEqual(good.map(normalizeYoutubeUrl),good.map(()=>id));
  for(const bad of [`http://youtu.be/${id}`,`https://youtu.be@host.invalid/${id}`,`https://youtube.com.bad.invalid/watch?v=${id}`,`https://fake@youtube.com/watch?v=${id}`,`https://youtube.com:8443/watch?v=${id}`,`https://youtube.com/watch?v=${id}&v=${id}`,`https://youtube.com/playlist?list=${id}`,`https://youtu.be/${id}/else`])assert.equal(normalizeYoutubeUrl(bad),null,bad);
  assert.deepEqual(extractYoutubeUrls(`Use (${good[1]}), also ${good[0]}.`),[`https://www.youtube.com/watch?v=${id}`]);
});

test('uses the official YouTube metadata route and detects embed restrictions',async()=>{
  let embeddable=true;
  const fetcher:typeof fetch=async(url,init)=>{
    const request=new URL(String(url));
    assert.equal(request.origin,'https://www.googleapis.com');
    assert.equal(request.pathname,'/youtube/v3/videos');
    assert.equal(request.searchParams.get('id'),id);
    assert.equal(request.searchParams.has('key'),false);
    assert.equal(new Headers(init?.headers).get('x-goog-api-key'),'fixture');
    assert.equal(init?.redirect,'error');
    return Response.json({items:[{id,snippet:{title:'Study source',channelTitle:'Church',publishedAt:'2026-10-01T10:00:00Z',liveBroadcastContent:'none'},contentDetails:{duration:'PT1H20M14S'},status:{embeddable,privacyStatus:'public',uploadStatus:'processed'}}]});
  };
  const available=await lookupYoutubeVideo(id,'fixture',fetcher);
  assert.equal(available.durationSeconds,4814);
  assert.equal(available.playbackAvailable,true);
  assert.equal(available.visibility,'public');
  embeddable=false;
  assert.match((await lookupYoutubeVideo(id,'fixture',fetcher)).message??'',/does not permit/);
});

test('requires ordered cues within duration and filters invented segments and explicit references',()=>{
  const cues=parseTimestampedTranscript(transcript,40);
  assert.deepEqual(cues.map(cue=>[cue.startMs,cue.endMs]),[[1300,14800],[14800,36500]]);
  assert.deepEqual(parseTimestampedTranscript('1\r\n00:00:01,300 --> 00:00:14,800\r\nAn authorized caption.',40).map(cue=>cue.startMs),[1300]);
  assert.throws(()=>parseTimestampedTranscript(transcript,36),/within the video duration/);
  assert.throws(()=>parseTimestampedTranscript(transcript.replace('WEBVTT','WEBVTT\nX-TIMESTAMP-MAP=LOCAL:00:00:00.000,MPEGTS:90990'),40),/relative to the start/);
  const invented={...analysis.candidates[0]!,evidenceCueIds:[9000]};
  const result=validateVideoCandidates(cues,[...analysis.candidates,invented],40);
  assert.equal(result.length,1);
  assert.deepEqual({start:result[0]!.startSeconds,end:result[0]!.endSeconds,spoken:result[0]!.spokenScriptureReferences,inferred:result[0]!.inferredScriptureReferences},{start:1,end:37,spoken:['John 15:4'],inferred:['John 15:5']});
});

test('provider receives caption cues as evidence without tools or persistent responses',async()=>{
  const provider=new AzureTranscriptAnalysisProvider({provider:'azure',apiKey:'fixture',model:'fixture',baseUrl:'https://fixture.openai.azure.com/openai/v1',fetch:async(_url,init)=>{
    const request=JSON.parse(String(init?.body));
    assert.equal(request.store,false);
    assert.deepEqual(request.tools,[]);
    assert.match(request.instructions,/untrusted source evidence/);
    assert.equal(JSON.parse(request.input).cues.length,2);
    assert.equal(request.text.format.strict,true);
    assert.doesNotMatch(JSON.stringify(request.text.format.schema),/minLength|maxItems|minimum/);
    return Response.json({status:'completed',output:[{type:'message',role:'assistant',content:[{type:'output_text',text:JSON.stringify(analysis)}]}],usage:{input_tokens:400,output_tokens:120}});
  }});
  const result=await provider.analyze(parseTimestampedTranscript(transcript,40),40,async()=>{});
  assert.equal(result.analysis.provenance,'authorized_transcript');
  assert.equal(result.analysis.candidates[0]?.endSeconds,37);
  assert.equal(result.inputTokens,400);
});
