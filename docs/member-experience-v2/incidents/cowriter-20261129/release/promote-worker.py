"""Worker r2: prepare is read only; deploy requires separate explicit parent worker GO."""
import importlib.util,pathlib,sys,json,datetime,copy
sys.dont_write_bytecode=True
out=pathlib.Path(__file__).parent
spec=importlib.util.spec_from_file_location('g03_release_cloud',out.parents[2]/'gates/G03/production/cloud.py')
cloud=importlib.util.module_from_spec(spec);spec.loader.exec_module(cloud);cloud.ROOT=out
def worker_state():
 app=cloud.az('containerapp','show','-n','rooted-worker','-g',cloud.RG,'-o','json');p=app['properties'];t=p['template'];c=t['containers'][0]
 assert c.get('command')==['node'] and c.get('args')==['dist/src/workers/worker.js']
 normalized=copy.deepcopy(t);normalized.pop('revisionSuffix',None);normalized['containers'][0].pop('image',None)
 revisions=cloud.az('containerapp','revision','list','-n','rooted-worker','-g',cloud.RG,'--query','[].{name:name,active:properties.active,health:properties.healthState,replicas:properties.replicas,running:properties.runningState}','-o','json')
 return {'checkedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'image':c['image'],'templateExceptImageRevisionHash':cloud.digest(normalized),'configurationHash':cloud.digest(p['configuration']),'activeRevisionsMode':p['configuration'].get('activeRevisionsMode'),'identityHash':cloud.digest(app.get('identity')),'envHash':cloud.digest(c.get('env',[])),'command':c.get('command'),'args':c.get('args'),'scale':t.get('scale'),'latest':p['latestRevisionName'],'ready':p.get('latestReadyRevisionName'),'revisions':revisions}
def verify_others(snapshot):
 before=json.loads((out/'production-postdeploy-cloud.json').read_text())
 for name in ['rooted-api','rooted-frontend-centralus','job']:
  for field in ['image','templateHash','envHash']:assert snapshot[name][field]==before[name][field],name+' '+field
 assert snapshot['rooted-api']['rawPreviewSettingFingerprint']==before['rooted-api']['rawPreviewSettingFingerprint']
mode=sys.argv[1]
if mode=='prepare':
 state=worker_state();baseline=json.loads((out/'production-preflight-cloud.json').read_text())['rooted-worker']
 assert state['image']==baseline['image'];assert state['envHash']==baseline['envHash']
 (out/'worker-preflight.json').write_text(json.dumps(state,indent=2));print(json.dumps(state,indent=2))
elif mode=='deploy':
 assert sys.argv[2:]==['--parent-worker-go'],'Separate explicit parent worker GO required'
 before=json.loads((out/'worker-preflight.json').read_text());state=worker_state()
 for key in ['image','templateExceptImageRevisionHash','configurationHash','identityHash','envHash','command','args','scale']:assert state[key]==before[key],key
 cloud.snapshot('worker-immediate-predeploy-cloud.json');verify_others(json.loads((out/'worker-immediate-predeploy-cloud.json').read_text()))
 artifact=json.loads((out/'production-artifact.json').read_text());assert artifact['localImageId']=='sha256:2a428ae27b6ca371dd8ed2edb00baa3d7992bbc556797d971de820c315a3f018'
 r=cloud.az('containerapp','update','-n','rooted-worker','-g',cloud.RG,'--image',artifact['image'],'--revision-suffix','cw-compat-fix-1129','-o','json')
 p=r['properties'];report={'image':artifact['image'],'latest':p['latestRevisionName'],'ready':p.get('latestReadyRevisionName'),'updatedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'mutation':'worker image and revision suffix only; same accepted API artifact; no env/command/scale/identity changes'}
 (out/'worker-deployment.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
elif mode=='verify':
 state=worker_state();(out/'worker-postdeploy.json').write_text(json.dumps(state,indent=2));before=json.loads((out/'worker-preflight.json').read_text())
 for key in ['templateExceptImageRevisionHash','configurationHash','identityHash','envHash','command','args','scale']:assert state[key]==before[key],key
 assert state['image']==json.loads((out/'production-artifact.json').read_text())['image']
 assert state['latest']==state['ready']=='rooted-worker--cw-compat-fix-1129'
 r=next(r for r in state['revisions'] if r['name']==state['ready']);assert r['active'] and r['health']=='Healthy' and r['replicas']==1
 active=[r for r in state['revisions'] if r['active'] and r['replicas']>0];assert len(active)==1 and active[0]['name']==state['ready'],'Rolling lifecycle must finish with only one active worker replica'
 cloud.snapshot('worker-postdeploy-cloud.json');verify_others(json.loads((out/'worker-postdeploy-cloud.json').read_text()))
 print('PASS same artifact worker Healthy/latestReady/one replica; full template exceptimage/revision, env, command, scale, configuration, identity and API/frontend/job preserved')
else:raise ValueError('Unknown action')
