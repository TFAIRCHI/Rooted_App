import pathlib,hashlib,json,subprocess,datetime
root=pathlib.Path(__file__).resolve().parents[6]
out=pathlib.Path(__file__).parent
def docker(*args):
 return json.loads(subprocess.check_output(['docker',*args],text=True))
files=['.gitattributes','Dockerfile','package.json','package-lock.json','backend/package.json','backend/tsconfig.json','backend/scripts/copy-assets.mjs','backend/scripts/prepare-migrations.mjs','backend/tests/operations/scripture-packaging.test.mjs','backend/tests/integrations/study-workflow.test.ts']
files+=sorted(str(p.relative_to(root)).replace('\\','/') for directory in ['backend/src','backend/contracts','backend/migrations','backend/scripture'] for p in (root/directory).rglob('*') if p.is_file())
source=[{'path':p,'sha256':hashlib.sha256((root/p).read_bytes()).hexdigest()} for p in files]
containers=[]
for name in ['rooted-cowriter-20261129-api','rooted-cowriter-20261129-worker','rooted-cowriter-20261129-frontend']:
 c=docker('inspect',name)[0]
 env={v.split('=',1)[0]:v.split('=',1)[1] for v in c['Config']['Env']}
 containers.append({'name':name,'id':c['Id'],'imageId':c['Image'],'imageTag':c['Config']['Image'],'labels':c['Config']['Labels'],'portBindings':c['HostConfig']['PortBindings'],'networks':list(c['NetworkSettings']['Networks']),'env':{k:v for k,v in env.items() if k in ['NODE_ENV','GATHER_E2E','EXTERNAL_SERVICES_ENABLED','ROOTED_WORKFLOW_FIXTURE','ROOTED_ENABLE_DEMO_LOGINS','ROOTED_MEMBER_V2_ENABLED','ROOTED_MEMBER_V2_PILOT_CHURCH_IDS','APP_ORIGIN','BACKEND_URL','ROOTED_PUBLIC_ORIGIN']},'state':c['State']['Status']})
report={'recordedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceFreeze':subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),'sourceFiles':source,'backend':docker('image','inspect','rooted-backend:fix-cowriter-schema-20261130-2','--format','{{json .Id}}'),'frontend':docker('image','inspect','rooted-frontend:v2-g03-homepage-20261128-5','--format','{{json .Id}}'),'database':'gather_cowriter_20261129_1af3dc60213e4a6e83975a4d24a85123','containers':containers,'stageUrl':'http://127.0.0.1:3334','apiUrl':'http://127.0.0.1:4505','providerCalls':0}
(out/'CANDIDATE.json').write_text(json.dumps(report,indent=2))
print(json.dumps({'sourceFreeze':report['sourceFreeze'],'sourceFileCount':len(source),'backend':report['backend'],'frontend':report['frontend'],'containers':[{k:c[k] for k in ['name','id','imageId','state']} for c in containers]},indent=2))
