import { ManagedIdentityCredential, DefaultAzureCredential } from '@azure/identity';
import { hasDisallowedControls, IntegrationError } from './errors.js';

export const narrationVoice='en-US-AndrewMultilingualNeural';
export const narrationProfile='v2-sentence-200-paragraph-700';
export const maxNarrationCharacters=8000;
const escapeXml=(text:string)=>text.replace(/[<>&"']/g,char=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[char]!));

export function speechSettings(env:NodeJS.ProcessEnv=process.env){
  const endpoint=env.AZURE_SPEECH_ENDPOINT,resourceId=env.AZURE_SPEECH_RESOURCE_ID;
  if(env.STUDY_SPEECH_ENABLED!=='true'||!endpoint||!/^https:\/\/[a-z0-9-]+\.cognitiveservices\.azure\.com\/?$/.test(endpoint)||!resourceId?.startsWith('/subscriptions/'))throw new IntegrationError('SPEECH_UNAVAILABLE','Natural-voice audio is temporarily unavailable. Please read the study below.',503);
  return {endpoint:endpoint.replace(/\/$/,''),resourceId};
}
export function narrationSsml(text:string){
  if(!text.trim()||text.length>maxNarrationCharacters||text.split(/\s+/).length>1200||hasDisallowedControls(text))throw new IntegrationError('SPEECH_TEXT_LIMIT','This study is too long for audio. The full text remains available.',422);
  const paragraphs=text.split(/\n\s*\n/).map(part=>`<p>${escapeXml(part)}</p>`).join('<break time="700ms"/>');
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xmlns:mstts="https://www.w3.org/2001/mstts" xml:lang="en-US"><voice name="${narrationVoice}"><mstts:silence type="Sentenceboundary" value="200ms"/><prosody rate="-5%">${paragraphs}</prosody></voice></speak>`;
}
export interface Narrator { synthesize(text:string):Promise<Buffer> }
export class AzureStudyNarrator implements Narrator {
  constructor(private readonly fetcher:typeof fetch=globalThis.fetch,private readonly accessToken?:()=>Promise<string>){}
  async synthesize(text:string){
    const config=speechSettings();const ssml=narrationSsml(text);
    const credential=process.env.NODE_ENV==='production'?new ManagedIdentityCredential():new DefaultAzureCredential();
    const token=this.accessToken?await this.accessToken():(await credential.getToken('https://cognitiveservices.azure.com/.default')).token;
    let response:Response;
    try{response=await this.fetcher(`${config.endpoint}/tts/cognitiveservices/v1`,{method:'POST',headers:{Authorization:`Bearer aad#${config.resourceId}#${token}`,'Content-Type':'application/ssml+xml','X-Microsoft-OutputFormat':'audio-24khz-96kbitrate-mono-mp3','User-Agent':'RootedStudyNarration'},body:ssml,signal:AbortSignal.timeout(45000),redirect:'error'});}catch{throw new IntegrationError('SPEECH_PROVIDER_FAILED','Audio could not be prepared. Please try again shortly.',503);}
    if(!response.ok)throw new IntegrationError('SPEECH_PROVIDER_FAILED','Audio could not be prepared. Please try again shortly.',503);
    const chunks:Buffer[]=[];let total=0;
    if(!response.body)throw new IntegrationError('SPEECH_EMPTY','Audio could not be prepared.',502);
    for await(const chunk of response.body){total+=chunk.length;if(total>10_000_000){await response.body.cancel().catch(()=>{});throw new IntegrationError('SPEECH_OUTPUT_LIMIT','Audio exceeded the size limit.',502);}chunks.push(Buffer.from(chunk));}
    if(total<100)throw new IntegrationError('SPEECH_EMPTY','Audio could not be prepared.',502);
    return Buffer.concat(chunks,total);
  }
}
