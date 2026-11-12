import { createHash } from 'node:crypto';
import sharp, { type Metadata } from 'sharp';
import { azureBaseUrl } from './cowriter.js';
import { IntegrationError, hasDisallowedControls } from './errors.js';

export interface StudyImageConfig { baseUrl:string; apiKey:string; deployment:string; fetch?:typeof fetch }
export interface ImageRequest { prompt:string; actorId:string; size?:'1024x1024'|'1536x1024'|'1024x1536' }
export interface ImageEditRequest extends ImageRequest { image:Buffer; mimeType:'image/png'|'image/jpeg'|'image/webp' }
export interface ImageResult { bytes:Buffer; mimeType:'image/png'; width:number; height:number; sha256:string; requestId:string|null; usage:{inputTokens:number;outputTokens:number}|null }

const maxInputBytes=5_000_000,maxOutputBytes=8_000_000,maxResponseBytes=12_000_000;

export function studyImageConfig(env:NodeJS.ProcessEnv=process.env):StudyImageConfig {
  studyImageQueueEnabled(env);
  const deployment=env.AZURE_OPENAI_IMAGE_DEPLOYMENT??env.AZURE_OPENAI_IMAGE_GENERATION_DEPLOYMENT;
  if(!env.AZURE_OPENAI_IMAGE_API_KEY||!deployment||!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(deployment))throw new IntegrationError('IMAGE_CONFIGURATION','Configure the approved image deployment and server-side credential',503);
  return {baseUrl:azureBaseUrl(env.AZURE_OPENAI_IMAGE_ENDPOINT??''),apiKey:env.AZURE_OPENAI_IMAGE_API_KEY,deployment};
}

export function studyImageQueueEnabled(env:NodeJS.ProcessEnv=process.env):void {
  if(env.EXTERNAL_SERVICES_ENABLED!=='true'||env.STUDY_IMAGE_ENABLED!=='true')throw new IntegrationError('IMAGE_DISABLED','Study images are disabled in server configuration',503);
}

export function validateImageRequest(input:ImageRequest){
  if(!input.prompt.trim()||input.prompt.length>4000||hasDisallowedControls(input.prompt)||/<[^>]*>|https?:\/\//i.test(input.prompt))throw new IntegrationError('INVALID_IMAGE_PROMPT','Use a plain-text image request under 4,000 characters',422);
  if(!input.actorId||input.actorId.length>200)throw new IntegrationError('INVALID_IMAGE_ACTOR','An initiating user is required',422);
  if(input.size&&!['1024x1024','1536x1024','1024x1536'].includes(input.size))throw new IntegrationError('INVALID_IMAGE_SIZE','Choose a supported image size',422);
}

async function boundedJson(response:Response):Promise<Record<string,unknown>> {
  const announced=Number(response.headers.get('content-length'));
  if(Number.isFinite(announced)&&announced>maxResponseBytes)throw new IntegrationError('IMAGE_OUTPUT_LIMIT','Image response exceeded the allowed size',502);
  const reader=response.body?.getReader();
  if(!reader)throw new IntegrationError('INVALID_IMAGE_RESPONSE','Image response was empty',502);
  const chunks:Uint8Array[]=[];let total=0;
  for(;;){const part=await reader.read();if(part.done)break;total+=part.value.byteLength;if(total>maxResponseBytes){await reader.cancel();throw new IntegrationError('IMAGE_OUTPUT_LIMIT','Image response exceeded the allowed size',502);}chunks.push(part.value);}
  let parsed:unknown;try{parsed=JSON.parse(Buffer.concat(chunks,total).toString('utf8'));}catch{throw new IntegrationError('INVALID_IMAGE_RESPONSE','Image provider returned invalid JSON',502);}
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))throw new IntegrationError('INVALID_IMAGE_RESPONSE','Image provider returned invalid JSON',502);
  return parsed as Record<string,unknown>;
}

export class StudyImageProvider {
  constructor(private readonly config:StudyImageConfig){}

  async generate(input:ImageRequest):Promise<ImageResult> {
    validateImageRequest(input);
    return this.call('generations',JSON.stringify({model:this.config.deployment,prompt:input.prompt,size:input.size??'1536x1024',quality:'medium',n:1,output_format:'png',safety_identifier:createHash('sha256').update(input.actorId).digest('hex')}),'application/json');
  }

  async edit(input:ImageEditRequest):Promise<ImageResult> {
    validateImageRequest(input);
    if(input.image.length<1||input.image.length>maxInputBytes)throw new IntegrationError('INVALID_IMAGE_INPUT','Choose an image no larger than 5 MB',422);
    let metadata:Metadata;try{metadata=await sharp(input.image,{limitInputPixels:20_000_000}).metadata();}catch{throw new IntegrationError('INVALID_IMAGE_INPUT','Image bytes could not be decoded',422);}
    const formatMime={png:'image/png',jpeg:'image/jpeg',webp:'image/webp'} as const;
    if(!metadata.format||!(metadata.format in formatMime)||formatMime[metadata.format as keyof typeof formatMime]!==input.mimeType||!metadata.width||!metadata.height)throw new IntegrationError('INVALID_IMAGE_INPUT','Use a valid PNG, JPEG, or WebP image',422);
    const form=new FormData();form.append('model',this.config.deployment);form.append('prompt',input.prompt);form.append('size',input.size??'1536x1024');form.append('quality','medium');form.append('n','1');form.append('output_format','png');form.append('safety_identifier',createHash('sha256').update(input.actorId).digest('hex'));form.append('image',new Blob([new Uint8Array(input.image)],{type:input.mimeType}),'study-source-image');
    return this.call('edits',form);
  }

  private async call(kind:'generations'|'edits',body:BodyInit,contentType?:string):Promise<ImageResult> {
    let response:Response;
    try{response=await (this.config.fetch??globalThis.fetch)(`${this.config.baseUrl}/images/${kind}?api-version=preview`,{method:'POST',headers:{'api-key':this.config.apiKey,...(contentType?{'Content-Type':contentType}:{})},body,signal:AbortSignal.timeout(90_000),redirect:'error'});}catch{throw new IntegrationError('IMAGE_TRANSPORT','Image provider could not be reached',503);}
    if(!response.ok){
      const retry=Number(response.headers.get('retry-after'));
      if(response.status===429)throw new IntegrationError('IMAGE_RATE_LIMITED','Image provider rate limit reached',429,Number.isInteger(retry)&&retry>0&&retry<=120?retry:60);
      throw new IntegrationError(response.status>=500?'IMAGE_PROVIDER_FAILED':'IMAGE_PROVIDER_REJECTED','Image provider rejected the request',response.status>=500?502:422);
    }
    const value=await boundedJson(response);const data=value.data;
    if(!Array.isArray(data)||data.length!==1||!data[0]||typeof data[0]!=='object'||typeof data[0].b64_json!=='string'||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(data[0].b64_json))throw new IntegrationError('INVALID_IMAGE_RESPONSE','Image provider did not return one image',502);
    const bytes=Buffer.from(data[0].b64_json,'base64');if(!bytes.length||bytes.length>maxOutputBytes)throw new IntegrationError('IMAGE_OUTPUT_LIMIT','Image output exceeded the allowed size',502);
    let metadata:Metadata;try{metadata=await sharp(bytes,{limitInputPixels:20_000_000}).metadata();}catch{throw new IntegrationError('INVALID_IMAGE_RESPONSE','Image output could not be decoded',502);}
    if(metadata.format!=='png'||!metadata.width||!metadata.height||metadata.width>3840||metadata.height>3840)throw new IntegrationError('INVALID_IMAGE_RESPONSE','Image output format or dimensions were invalid',502);
    const usage=value.usage&&typeof value.usage==='object'&&!Array.isArray(value.usage)?value.usage as Record<string,unknown>:null;
    const parsedUsage=usage&&Number.isSafeInteger(usage.input_tokens)&&Number.isSafeInteger(usage.output_tokens)&&Number(usage.input_tokens)>=0&&Number(usage.output_tokens)>=0?{inputTokens:Number(usage.input_tokens),outputTokens:Number(usage.output_tokens)}:null;
    return {bytes,mimeType:'image/png',width:metadata.width,height:metadata.height,sha256:createHash('sha256').update(bytes).digest('hex'),requestId:response.headers.get('apim-request-id')??response.headers.get('x-request-id'),usage:parsedUsage};
  }
}
