import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GeminiYouTubeAnalysisProvider, geminiYouTubeModel, youtubeAnalysisConfig, type GeminiYouTubeConfig } from '../../src/integrations/gemini-youtube-analysis.js';

const segment = {
  title:'The gracious host',summary:'The speaker connects the overflowing cup with the host’s generosity.',
  rationale:'Connects a concrete illustration to the passage.',contextComplete:true,contextFlags:[],
  startSeconds:15,endSeconds:65,evidenceSeconds:[20,46],
  spokenScriptureReferences:['Psalm 23:5','Unknown 1:1'],inferredScriptureReferences:['Psalm 23:5','John 10:10'],
};

function fixture(segments: unknown[], modality = 'AUDIO', finishReason = 'STOP') {
  return new Response(JSON.stringify({
    candidates:[{finishReason,content:{parts:[
      {thought:true,text:'irrelevant internal reasoning'},
      {text:JSON.stringify({summary:'The sermon discusses abundance in Psalm 23.',themes:['Generosity','Generosity'],segments})},
    ]}}],
    usageMetadata:{promptTokenCount:1000,candidatesTokenCount:200,promptTokensDetails:[{modality,tokenCount:900}]},
  }));
}

const settings:GeminiYouTubeConfig = {project:'test-study-project',location:'global',model:geminiYouTubeModel,accessToken:async()=>'fixture-token'};

test('passes a canonical URL to the official endpoint and retains only bounded audio-based ranges', async () => {
  let authorized = false;
  const provider = new GeminiYouTubeAnalysisProvider({...settings,fetch:async(url, request)=>{
    assert.equal(authorized,true);
    assert.equal(url,'https://aiplatform.googleapis.com/v1/projects/test-study-project/locations/global/publishers/google/models/gemini-3.5-flash:generateContent');
    assert.equal(new Headers(request?.headers).get('authorization'),'Bearer fixture-token');
    const body=JSON.parse(String(request?.body));
    assert.equal(body.contents[0].parts[0].fileData.fileUri,'https://www.youtube.com/watch?v=I7Yx0DPqT1E');
    assert.equal(body.generationConfig.responseMimeType,'application/json');
    assert.equal(body.tools,undefined);
    return fixture([segment,segment,{...segment,endSeconds:1300},{...segment,evidenceSeconds:[1,2]}]);
  }});
  const result=await provider.analyze('I7Yx0DPqT1E',120,async()=>{authorized=true;});
  assert.equal(result.analysis.provenance,'youtube_gemini');
  assert.deepEqual(result.analysis.themes,['Generosity']);
  assert.equal(result.analysis.candidates.length,1);
  assert.deepEqual(result.analysis.candidates[0]?.evidenceSeconds,[20,46]);
  assert.deepEqual(result.analysis.candidates[0]?.evidenceCueIds,[]);
  assert.deepEqual(result.analysis.candidates[0]?.spokenScriptureReferences,['Psalm 23:5']);
  assert.deepEqual(result.analysis.candidates[0]?.inferredScriptureReferences,['John 10:10']);
  assert.equal(result.inputTokens,1000);
});

test('refuses noncanonical inputs, missing audio, and incomplete responses', async () => {
  for (const [response,code] of [[fixture([segment],'VIDEO'),'gemini_analysis_output'],[fixture([segment],'AUDIO','MAX_TOKENS'),'gemini_analysis_incomplete']] as const) {
    const provider=new GeminiYouTubeAnalysisProvider({...settings,fetch:async()=>response});
    await assert.rejects(provider.analyze('I7Yx0DPqT1E',120,async()=>{}),{code});
    await assert.rejects(provider.analyze('https://youtu.be/I7Yx0DPqT1E',120,async()=>{}),{code:'gemini_video_input'});
    await assert.rejects(provider.analyze('I7Yx0DPqT1E',2701,async()=>{}),{code:'gemini_video_input'});
  }
  assert.equal(youtubeAnalysisConfig({EXTERNAL_SERVICES_ENABLED:'true',STUDY_VIDEO_YOUTUBE_ANALYSIS_ENABLED:'true'}),null);
});
