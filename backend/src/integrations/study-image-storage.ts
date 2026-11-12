import { DefaultAzureCredential, ManagedIdentityCredential } from '@azure/identity';
import { BlobServiceClient } from '@azure/storage-blob';
import { IntegrationError } from './errors.js';

export interface ImageObjectStore {
  put(key:string,bytes:Buffer):Promise<void>;
  get(key:string):Promise<Buffer>;
  remove(key:string):Promise<void>;
}

const container='study-images';
const maxImageBytes=8_000_000;

export function studyImageStorageConfig(env:NodeJS.ProcessEnv=process.env):{account:string;container:string} {
  const account=env.AZURE_STUDY_IMAGE_STORAGE_ACCOUNT;
  if(!account||!/^[a-z0-9]{3,24}$/.test(account))throw new IntegrationError('IMAGE_STORAGE_CONFIGURATION','Configure the approved image storage account',503);
  return {account,container};
}

export function imageBlobKey(churchId:string,assetId:string):string {
  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if(!uuid.test(churchId)||!uuid.test(assetId))throw new IntegrationError('INVALID_IMAGE_KEY','Invalid image asset identifier',422);
  return `${churchId}/${assetId}.png`;
}

export class AzureImageObjectStore implements ImageObjectStore {
  private readonly service:BlobServiceClient;
  constructor(account:string,private readonly containerName=container,credential=process.env.NODE_ENV==='production'?new ManagedIdentityCredential():new DefaultAzureCredential()) {
    if(!/^[a-z0-9]{3,24}$/.test(account)||containerName!==container)throw new IntegrationError('IMAGE_STORAGE_CONFIGURATION','Invalid image storage target',503);
    this.service=new BlobServiceClient(`https://${account}.blob.core.windows.net`,credential);
  }
  private blob(key:string){
    if(!/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.png$/i.test(key))throw new IntegrationError('INVALID_IMAGE_KEY','Invalid image asset identifier',422);
    return this.service.getContainerClient(this.containerName).getBlockBlobClient(key);
  }
  async put(key:string,bytes:Buffer):Promise<void> {
    if(!bytes.length||bytes.length>maxImageBytes)throw new IntegrationError('IMAGE_OUTPUT_LIMIT','Image output exceeded the allowed size',422);
    try{await this.blob(key).uploadData(bytes,{blobHTTPHeaders:{blobContentType:'image/png',blobCacheControl:'private, no-store'},conditions:{ifNoneMatch:'*'}});}catch{throw new IntegrationError('IMAGE_STORAGE_FAILED','Image storage write failed',503);}
  }
  async get(key:string):Promise<Buffer> {
    try{
      const download=await this.blob(key).download();const stream=download.readableStreamBody;
      if(!stream)throw new Error('empty image');
      const chunks:Buffer[]=[];let total=0;
      for await(const chunk of stream){const part=Buffer.from(chunk);total+=part.length;if(total>maxImageBytes)throw new Error('oversize image');chunks.push(part);}
      if(!total)throw new Error('empty image');return Buffer.concat(chunks,total);
    }catch{throw new IntegrationError('IMAGE_STORAGE_FAILED','Image storage read failed',503);}
  }
  async remove(key:string):Promise<void> {
    try{await this.blob(key).deleteIfExists();}catch{throw new IntegrationError('IMAGE_STORAGE_FAILED','Image storage removal failed',503);}
  }
}
