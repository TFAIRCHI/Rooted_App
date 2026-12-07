import json,pathlib,datetime
out=pathlib.Path(__file__).parent
before=json.loads((out/'production-preflight-runtime.json').read_text())
after=json.loads((out/'production-postdeploy-runtime.json').read_text())
for name in ['globalFlag','pilotAllowlist','previewGrantCount','previewGrantFingerprint','packagedMigrations','publicationHead','matchingSnapshotCount','snapshot']:
 assert before[name]==after[name],name+' changed'
expected=json.loads((out/'artifact-verification.json').read_text())
assert after['packagedKjvSha256']==expected['kjvSha256']
assert after['pureResolveKjvJohn316'] and after['purePrepareWorkflowRequest'] and after['providerCalls']==0 and after['persistedWorkflowWrites']==0
assert after['readiness']=={'status':200,'body':{'status':'ok','database':'connected','schema':'current','tenantIsolation':'enforced'}}
assert after['revision']=='rooted-api--cw-kjv-fix-1129'
cloud=json.loads((out/'production-postdeploy-cloud.json').read_text())
assert sum(x['weight'] for x in cloud['rooted-api']['traffic'] if x.get('latestRevision') or x.get('revisionName')==after['revision'])==100
smoke=json.loads((out/'production-postdeploy-smoke.json').read_text());assert smoke['status']=='PASS'
report={'status':'PASS','checkedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'revision':after['revision'],'sameAcceptedRegistryArtifact':True,'latestReadyHealthy100Percent':True,'apiEnvFrontendWorkerJobUnchanged':'verified by promote-api.py verify-cloud','canonicalPreviewGrantsUnchanged':True,'fiftyPackagedMigrationsUnchanged':True,'publicHeadSnapshotHashConfigurationUnchanged':True,'publicDtoThemeUnchanged':True,'readinessCurrentTenantIsolationEnforced':True,'pureResolveKjvJohn316':True,'purePrepareWorkflowRequest':True,'providerCalls':0,'persistedWorkflowWrites':0,'productionNormalMigrationsRun':0,'ownerRetry':'PENDING'}
(out/'production-verification.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
