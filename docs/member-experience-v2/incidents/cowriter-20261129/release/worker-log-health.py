"""Read existing worker console logs; emit only technical crash counts, never log bodies."""
import importlib.util,pathlib,sys,json,subprocess,datetime
sys.dont_write_bytecode=True
out=pathlib.Path(__file__).parent
spec=importlib.util.spec_from_file_location('g03_release_cloud',out.parents[2]/'gates/G03/production/cloud.py')
cloud=importlib.util.module_from_spec(spec);spec.loader.exec_module(cloud)
revision='rooted-worker--cw-compat-fix-1129'
replicas=cloud.az('containerapp','replica','list','-n','rooted-worker','-g',cloud.RG,'--revision',revision,'-o','json');assert len(replicas)==1
p=subprocess.run([cloud.AZ,'-m','azure.cli','containerapp','logs','show','-n','rooted-worker','-g',cloud.RG,'--revision',revision,'--replica',replicas[0]['name'],'--container','rooted-worker','--tail','100','--follow','false','--format','json'],capture_output=True,text=True)
report={'checkedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'revision':revision,'replica':replicas[0]['name'],'mode':'read-only existing console logs; technical marker counts only; log text not emitted or saved','commandSucceeded':p.returncode==0}
if p.returncode:report['status']='UNAVAILABLE'
else:
 report['workerIterationFailureMarkers']=p.stdout.count('Worker iteration failed')
 report['uncaughtExceptionMarkers']=p.stdout.count('uncaughtException')
 report['unhandledRejectionMarkers']=p.stdout.count('unhandledRejection')
 report['status']='PASS' if not any(report[k] for k in ['workerIterationFailureMarkers','uncaughtExceptionMarkers','unhandledRejectionMarkers']) else 'FAIL'
(out/'worker-log-health.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
assert report['status']=='PASS'
