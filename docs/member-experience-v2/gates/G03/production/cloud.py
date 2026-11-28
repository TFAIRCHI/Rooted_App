import subprocess,json,pathlib,hashlib,datetime,sys,base64,zlib
AZ=r'C:\Program Files\Microsoft SDKs\Azure\CLI2\python.exe'
ROOT=pathlib.Path(__file__).parent
RG='rooted_study_app'
def az(*args):
 p=subprocess.run([AZ,'-m','azure.cli',*args],capture_output=True,text=True)
 if p.returncode: raise RuntimeError('Azure command failed: '+str(args[:3])+'; exit '+str(p.returncode))
 try: return json.loads(p.stdout) if p.stdout.strip() else None
 except json.JSONDecodeError: return [json.loads(line) for line in p.stdout.splitlines() if line.strip()]
def digest(obj): return hashlib.sha256(json.dumps(obj,sort_keys=True).encode()).hexdigest()
def snapshot(target):
 out={'checkedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'mode':'read-only existing Azure resources'}
 for name in ['rooted-api','rooted-frontend-centralus','rooted-worker']:
  a=az('containerapp','show','-n',name,'-g',RG,'-o','json'); p=a['properties']; c=p['template']['containers'][0]; env=c.get('env',[])
  out[name]={'image':c['image'],'latest':p['latestRevisionName'],'ready':p.get('latestReadyRevisionName'),'traffic':(p['configuration'].get('ingress') or {}).get('traffic'),'fqdn':(p['configuration'].get('ingress') or {}).get('fqdn'),'templateHash':digest(p['template']),'envHash':digest(env),'envWithoutRolloutHash':digest([e for e in env if e['name'] not in ['ROOTED_MEMBER_V2_ENABLED','ROOTED_MEMBER_V2_PILOT_CHURCH_IDS']]),'flag':[e for e in env if e['name']=='ROOTED_MEMBER_V2_ENABLED'],'pilot':[e for e in env if e['name']=='ROOTED_MEMBER_V2_PILOT_CHURCH_IDS'],'rawPreviewSettingFingerprint':hashlib.sha256(next((e.get('value','') for e in env if e['name']=='ROOTED_PREVIEW_ADMIN_USER_IDS'),'').encode()).hexdigest()[:16]}
  if name!='rooted-worker':
   out[name]['revisions']=az('containerapp','revision','list','-n',name,'-g',RG,'--query','[].{name:name,active:properties.active,health:properties.healthState,replicas:properties.replicas,running:properties.runningState}','-o','json')
 t=az('containerapp','job','show','-n','rooted-migrate','-g',RG,'--query','properties.template','-o','json');c=t['containers'][0]
 out['job']={'templateHash':digest(t),'image':c['image'],'command':c.get('command'),'args':c.get('args'),'envHash':digest(c.get('env',[])),'envNames':sorted(e['name'] for e in c.get('env',[]))}
 out['backup']=az('postgres','flexible-server','show','-n','rooted-postgres-centralus','-g',RG,'--query','{state:state,backup:backup}','-o','json')
 (ROOT/target).write_text(json.dumps(out,indent=2));print(json.dumps(out,indent=2))
if __name__=='__main__':
 if sys.argv[1]=='snapshot': snapshot(sys.argv[2])
 elif sys.argv[1]=='exec':
  code=pathlib.Path(sys.argv[2]).read_text();encoded=base64.b64encode(zlib.compress(code.encode())).decode()
  command='node -e "eval(require(\'zlib\').inflateSync(Buffer.from(\''+encoded+'\',\'base64\')).toString())"'
  p=subprocess.run([AZ,'-m','azure.cli','containerapp','exec','-n','rooted-api','-g',RG,'--command',command])
  if p.returncode: raise RuntimeError('Readonly container exec failed, exit '+str(p.returncode))

