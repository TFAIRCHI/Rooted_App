import subprocess,sys,base64,json,pathlib
AZ=r'C:\Program Files\Microsoft SDKs\Azure\CLI2\python.exe'
ROOT=pathlib.Path(__file__).parent
def az(*args):
 p=subprocess.run([AZ,'-m','azure.cli',*args],capture_output=True,text=True)
 if p.returncode: raise RuntimeError(p.stderr)
 return json.loads(p.stdout) if p.stdout.strip() else None
if sys.argv[1]=='migrate':
 template=az('containerapp','job','show','-n','rooted-migrate','-g','rooted_study_app','--query','properties.template','-o','json')
 container=template['containers'][0]
 assert container['command']==['node'] and container['args']==['dist/src/infrastructure/migrate.js']
 assert {e['name'] for e in container['env']}=={'NODE_ENV','MIGRATION_DATABASE_URL','RUNTIME_DATABASE_PASSWORD'}
 container['image']='rootedtogethercr-dudpd0aebzeqewa2.azurecr.io/rooted-backend@sha256:ba7386eef056d679c65a1925ca8e6a8a16ccc04fedd6ce53c006cedb4350b308'
 target=ROOT/'migration-execution.json';target.write_text(json.dumps(template))
 result=az('containerapp','job','start','-n','rooted-migrate','-g','rooted_study_app','--yaml',str(target),'-o','json')
 print(json.dumps({'name':result['name'],'id':result['id']}))
elif sys.argv[1]=='schema':
 code=(ROOT/'schema-read.cjs').read_text().replace("JSON.parse(fs.readFileSync('dist/migrations/checksums.json','utf8'))",(ROOT.parents[5]/'backend/migrations/checksums.json').read_text())
 encoded=base64.b64encode(code.encode()).decode()
 expr="eval(Buffer.from('"+encoded+"','base64').toString())"
 template=az('containerapp','job','show','-n','rooted-migrate','-g','rooted_study_app','--query','properties.template','-o','json')
 container=template['containers'][0]
 container['image']='rootedtogethercr-dudpd0aebzeqewa2.azurecr.io/rooted-backend@sha256:ba7386eef056d679c65a1925ca8e6a8a16ccc04fedd6ce53c006cedb4350b308'
 container['command']=['node'];container['args']=['-e',expr]
 container['env'].append({'name':'EXPECT_COUNT','value':sys.argv[2]})
 target=ROOT/('readonly-execution-'+sys.argv[2]+'.json');target.write_text(json.dumps(template))
 result=az('containerapp','job','start','-n','rooted-migrate','-g','rooted_study_app','--yaml',str(target),'-o','json')
 print(json.dumps({'name':result['name'],'id':result['id']}))
elif sys.argv[1]=='exec':
 code=pathlib.Path(sys.argv[2]).read_text()
 encoded=base64.b64encode(code.encode()).decode()
 command='node -e "eval(Buffer.from(\''+encoded+'\',\'base64\').toString())"'
 subprocess.run([AZ,'-m','azure.cli','containerapp','exec','-n','rooted-api','-g','rooted_study_app','--command',command],check=True)
elif sys.argv[1]=='snapshot':
 out={}
 for name in ['rooted-api','rooted-frontend-centralus','rooted-worker']:
  app=az('containerapp','show','-n',name,'-g','rooted_study_app','-o','json')
  p=app['properties'];c=p['template']['containers'][0]
  import hashlib
  env=c.get('env',[])
  out[name]={'image':c['image'],'latest':p['latestRevisionName'],'ready':p.get('latestReadyRevisionName'),'traffic':(p['configuration'].get('ingress') or {}).get('traffic'),'envHash':hashlib.sha256(json.dumps(env,sort_keys=True).encode()).hexdigest(),'flag':[e for e in env if e['name']=='ROOTED_MEMBER_V2_ENABLED'],'previewFingerprint':hashlib.sha256(next((e.get('value','') for e in env if e['name']=='ROOTED_PREVIEW_ADMIN_USER_IDS'),'').encode()).hexdigest()[:16]}
 out['job']=az('containerapp','job','show','-n','rooted-migrate','-g','rooted_study_app','--query','properties.template.containers[0].{image:image,command:command,args:args}','-o','json')
 out['backup']=az('postgres','flexible-server','show','-n','rooted-postgres-centralus','-g','rooted_study_app','--query','{state:state,backup:backup}','-o','json')
 (ROOT/sys.argv[2]).write_text(json.dumps(out,indent=2));print(json.dumps(out,indent=2))

