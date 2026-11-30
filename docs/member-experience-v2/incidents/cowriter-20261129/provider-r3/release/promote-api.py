"""Run only after explicit parent promotion GO. No migrations or frontend/worker writes."""
import importlib.util,pathlib,sys,json,subprocess,hashlib,datetime
sys.dont_write_bytecode=True
out=pathlib.Path(__file__).parent
source=out.parents[3]/'gates'/'G03'/'production'/'cloud.py'
spec=importlib.util.spec_from_file_location('g03_release_cloud',source)
cloud=importlib.util.module_from_spec(spec);spec.loader.exec_module(cloud)
REG='rootedtogethercr-dudpd0aebzeqewa2.azurecr.io'
TAG='rooted-backend:fix-cowriter-schema-20261130-2'
def run(*args):
 p=subprocess.run(args,capture_output=True,text=True)
 if p.returncode:raise RuntimeError('Command failed: '+str(args[:2])+'; exit '+str(p.returncode))
 return p.stdout+p.stderr
def verify_source():
 c=json.loads((out/'CANDIDATE.json').read_text());root=out.parents[5]
 for entry in c['sourceFiles']:assert hashlib.sha256((root/entry['path']).read_bytes()).hexdigest()==entry['sha256'],entry['path']
 assert json.loads(run('docker','image','inspect',TAG))[0]['Id']==c['backend']
 return c
def verify_unchanged(snapshot):
 baseline=json.loads((out/'production-preflight-cloud.json').read_text())
 for name in ['rooted-frontend-centralus','rooted-worker','job']:
  for key in ['image','envHash','templateHash']:assert snapshot[name][key]==baseline[name][key],name+' '+key
 assert snapshot['rooted-api']['envHash']==baseline['rooted-api']['envHash']
 assert snapshot['rooted-api']['rawPreviewSettingFingerprint']==baseline['rooted-api']['rawPreviewSettingFingerprint']
if len(sys.argv)!=3 or sys.argv[2]!='--parent-go':raise RuntimeError('Explicit parent GO required for this cloud mutation helper')
if sys.argv[1]=='push':
 c=verify_source()
 run(cloud.AZ,'-m','azure.cli','acr','login','-n','rootedtogethercr')
 remote=REG+'/'+TAG
 run('docker','tag',TAG,remote)
 logs=run('docker','push',remote);(out/'backend-push.log').write_text(logs)
 digest=cloud.az('acr','repository','show','-n','rootedtogethercr','--image',TAG,'--query','digest','-o','json')
 report={'sourceFreeze':c['sourceFreeze'],'localImageId':c['backend'],'tag':TAG,'registryDigest':digest,'image':REG+'/rooted-backend@'+digest,'pushedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat()}
 (out/'production-artifact.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
elif sys.argv[1]=='deploy':
 verify_source();cloud.ROOT=out;cloud.snapshot('production-immediate-predeploy-cloud.json')
 current=json.loads((out/'production-immediate-predeploy-cloud.json').read_text());verify_unchanged(current)
 baseline=json.loads((out/'production-preflight-cloud.json').read_text())
 assert current['rooted-api']['templateHash']==baseline['rooted-api']['templateHash'],'API changed since preflight'
 image=json.loads((out/'production-artifact.json').read_text())['image']
 r=cloud.az('containerapp','update','-n','rooted-api','-g',cloud.RG,'--image',image,'--revision-suffix','cwschema-fix-1130','-o','json')
 p=r['properties'];report={'image':image,'latest':p['latestRevisionName'],'ready':p.get('latestReadyRevisionName'),'updatedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'mutation':'API image and revision suffix only; no env/migration/worker/frontend/job writes'}
 (out/'production-deployment.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
elif sys.argv[1]=='verify-cloud':
 cloud.ROOT=out;cloud.snapshot('production-postdeploy-cloud.json')
 current=json.loads((out/'production-postdeploy-cloud.json').read_text());verify_unchanged(current)
 assert current['rooted-api']['image']==json.loads((out/'production-artifact.json').read_text())['image']
 assert current['rooted-api']['latest']==current['rooted-api']['ready']
 revision=next(x for x in current['rooted-api']['revisions'] if x['name']==current['rooted-api']['ready'])
 assert revision['health']=='Healthy' and revision['active']
 print('PASS API candidate healthy; env/grant fingerprint/frontend/worker/job unchanged')
else:raise ValueError('Unknown action')
