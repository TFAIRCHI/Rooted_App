import { BlobServiceClient } from '@azure/storage-blob';
import { ManagedIdentityCredential, DefaultAzureCredential } from '@azure/identity';
import { IntegrationError } from './errors.js';

export interface AudioStore {put(key:string,bytes:Buffer):Promise<void>;get(key:string):Promise<Buffer>}
export class AzureStudyAudioStore implements AudioStore {
  private blob(key:string){
    const account=process.env.AZURE_STUDY_AUDIO_STORAGE_ACCOUNT;
    if(!account||!/^[a-z0-9]{3,24}$/.test(account)||!/^[-a-f0-9]{36}\/[a-f0-9]{64}\.mp3$/.test(key))throw new IntegrationError('SPEECH_STORAGE_CONFIGURATION','Audio storage is unavailable.',503);
    const credential=process.env.NODE_ENV==='production'?new ManagedIdentityCredential():new DefaultAzureCredential();
    return new BlobServiceClient(`https://${account}.blob.core.windows.net`,credential).getContainerClient('study-audio').getBlockBlobClient(key);
  }
  async put(key:string,bytes:Buffer){await this.blob(key).uploadData(bytes,{blobHTTPHeaders:{blobContentType:'audio/mpeg',blobCacheControl:'private, no-store'}});}
  async get(key:string){return this.blob(key).downloadToBuffer();}
}
