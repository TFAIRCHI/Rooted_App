import sys,json,pathlib,subprocess,hashlib,datetime,base64,tempfile,os
from cloud import az,ROOT,RG,digest
REG='rootedtogethercr-dudpd0aebzeqewa2.azurecr.io'
CAND=json.loads((ROOT.parent/'stage/CANDIDATE.json').read_text())
def run(*args):
 p=subprocess.run(args,capture_output=True,text=True)
 if p.returncode: raise RuntimeError('Command failed '+str(args[:2])+': '+p.stderr[-1000:])
 return p.stdout

def job(mode):
 t=az('containerapp','job','show','-n','rooted-migrate','-g',RG,'--query','properties.template','-o','json'); assert digest(t)==json.loads((ROOT/'preflight-cloud.json').read_text())['job']['templateHash']
 c=t['containers'][0];assert c['command']==['node'] and c['args']==['dist/src/infrastructure/migrate.js'];assert sorted(e['name'] for e in c['env'])==['MIGRATION_DATABASE_URL','NODE_ENV','RUNTIME_DATABASE_PASSWORD']
 d=json.loads((ROOT/'artifacts.json').read_text())['backend']['digest'];c['image']=REG+'/rooted-backend@'+d
 if mode!='migrate':
  code=(ROOT/'schema-job.cjs').read_text().replace('__MANIFEST__',pathlib.Path('backend/migrations/checksums.json').read_text()).replace('__COUNT__','49' if mode=='preflight-schema' else '50')
  c['command']=['node'];c['args']=['-e',"eval(Buffer.from('"+base64.b64encode(code.encode()).decode()+"','base64').toString())"]
 f=tempfile.NamedTemporaryFile(mode='w',suffix='.json',delete=False);json.dump(t,f);f.close()
 try:r=az('containerapp','job','start','-n','rooted-migrate','-g',RG,'--yaml',f.name,'-o','json')
 finally:os.unlink(f.name)
 result={'name':r['name'],'mode':mode,'startedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'image':c['image'],'templateOverride':'full existing template; persistent unchanged; normal migration image only override' if mode=='migrate' else 'full existing template; readonly metadata command only; secretrefs preserved'}
 (ROOT/(mode+'-execution.json')).write_text(json.dumps(result,indent=2));print(json.dumps(result))
if sys.argv[1]=='artifacts':
 run('git','merge-base','--is-ancestor',CAND['sourceCommit'],'HEAD')
 for p,h in CAND['sourceHashes'].items():assert hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()==h,p
 out={}
 for key in ['backend','frontend']:
  i=CAND['images'][key];assert json.loads(run('docker','image','inspect',i['tag']))[0]['Id']==i['imageId'];out[key]={'tag':i['tag'],'imageId':i['imageId']}
 out['sourceCommit']=CAND['sourceCommit'];out['sourceHashes']='34/34 matched';(ROOT/'artifacts.json').write_text(json.dumps(out,indent=2));print(json.dumps(out))
elif sys.argv[1]=='push':
 run(r'C:\Program Files\Microsoft SDKs\Azure\CLI2\python.exe','-m','azure.cli','acr','login','-n','rootedtogethercr')
 out=json.loads((ROOT/'artifacts.json').read_text())
 for key in ['backend','frontend']:
  tag=out[key]['tag'];remote=REG+'/'+tag;run('docker','tag',tag,remote);logs=run('docker','push',remote);(ROOT/(key+'-push.log')).write_text(logs)
  repository,version=tag.split(':');d=az('acr','repository','show','-n','rootedtogethercr','--image',repository+':'+version,'--query','digest','-o','json');out[key]['digest']=d;print(key+' '+d)
 (ROOT/'artifacts.json').write_text(json.dumps(out,indent=2))
elif sys.argv[1] in ['preflight-schema','migrate','post-schema']:job(sys.argv[1])
elif sys.argv[1]=='job-status':
 e=json.loads((ROOT/(sys.argv[2]+'-execution.json')).read_text());r=az('containerapp','job','execution','show','-n','rooted-migrate','-g',RG,'--job-execution-name',e['name'],'-o','json');summary={'name':r['name'],'status':r['properties'].get('status'),'startTime':r['properties'].get('startTime'),'endTime':r['properties'].get('endTime')};(ROOT/(sys.argv[2]+'-status.json')).write_text(json.dumps(summary,indent=2));print(json.dumps(summary))
elif sys.argv[1]=='job-logs':
 e=json.loads((ROOT/(sys.argv[2]+'-execution.json')).read_text());r=run(r'C:\Program Files\Microsoft SDKs\Azure\CLI2\python.exe','-m','azure.cli','containerapp','job','logs','show','-n','rooted-migrate','-g',RG,'--execution',e['name'],'--container','rooted-migrate','--tail','100');(ROOT/(sys.argv[2]+'-logs.txt')).write_text(r,encoding='utf-8');print(r)
elif sys.argv[1]=='deploy':
 key=sys.argv[2];a=json.loads((ROOT/'artifacts.json').read_text())[key];name='rooted-api' if key=='backend' else 'rooted-frontend-centralus';args=['containerapp','update','-n',name,'-g',RG,'--image',REG+'/rooted-'+key+'@'+a['digest'],'--revision-suffix','g03-homepage-r2-1128']
 if key=='backend':args+=['--set-env-vars','ROOTED_MEMBER_V2_ENABLED=true','ROOTED_MEMBER_V2_PILOT_CHURCH_IDS='+json.dumps([json.loads((ROOT.parent/'PILOT-BINDING.json').read_text())['churchId']],separators=(',',':'))]
 r=az(*args,'-o','json');p=r['properties'];print(json.dumps({'latest':p['latestRevisionName'],'ready':p.get('latestReadyRevisionName')}))
