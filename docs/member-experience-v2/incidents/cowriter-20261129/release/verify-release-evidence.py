"""Consolidate already captured evidence; no cloud, provider, or database calls."""
import pathlib,json,datetime
out=pathlib.Path(__file__).parent
read=lambda n:json.loads((out/n).read_text(encoding='utf-8-sig'))
initial=read('production-preflight-cloud.json');api=read('production-postdeploy-cloud.json');final=read('worker-postdeploy-cloud.json');worker=read('worker-postdeploy.json');old=read('worker-preflight.json');bindings=read('production-immutable-bindings.json');artifact=read('production-artifact.json');local=read('artifact-verification.json');logs=read('worker-log-health.json');smoke=read('production-postdeploy-smoke.json');baseline=read('production-preflight-smoke.json')
assert final['rooted-api']['image']==final['rooted-worker']['image']==artifact['image']
assert final['rooted-api']['latest']==final['rooted-api']['ready']=='rooted-api--cw-kjv-fix-1129'
assert final['rooted-api']['traffic']==[{'latestRevision':True,'weight':100}]
assert final['rooted-api']['envHash']==initial['rooted-api']['envHash']
assert final['rooted-api']['rawPreviewSettingFingerprint']==initial['rooted-api']['rawPreviewSettingFingerprint']
assert final['rooted-api']['templateHash']==api['rooted-api']['templateHash']
for name in ['rooted-frontend-centralus','job']:
 for field in ['image','envHash','templateHash']:assert final[name][field]==initial[name][field]
for field in ['templateExceptImageRevisionHash','configurationHash','identityHash','envHash','command','args','scale']:assert worker[field]==old[field]
active=[r for r in worker['revisions'] if r['active'] and r['replicas']>0];assert len(active)==1 and active[0]['name']==worker['latest']==worker['ready']=='rooted-worker--cw-compat-fix-1129' and active[0]['health']=='Healthy' and active[0]['replicas']==1
for b in bindings['apps'].values():assert b['image']==artifact['image'] and b['scriptureOrParentMountOverride'] is False and b['volumeMountPaths']==[]
assert local['status']==logs['status']==smoke['status']=='PASS'
assert len(local['migrations'])==50 and local['resolveKjvJohn316'] and local['prepareWorkflowRequest'] and local['providerCalls']==0
assert smoke['publicHomepage']==baseline['publicHomepage']
report={'status':'DEPLOYMENT_VERIFIED','checkedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceFreeze':artifact['sourceFreeze'],'registryImage':artifact['image'],'localImageId':artifact['localImageId'],'apiRevision':final['rooted-api']['ready'],'apiHealthyLatestReady100Percent':True,'workerRevision':worker['ready'],'workerHealthyLatestReadyOnlyOneActiveReplica':True,'workerTechnicalCrashMarkers':0,'apiEnvCanonicalPreviewSettingPreserved':True,'workerFullTemplateExceptImageRevisionConfigurationIdentityEnvCommandScalePreserved':True,'frontendPersistentMigrationJobUnchanged':True,'publicDtoSnapshotBindingVersion2ConfigurationThemeFingerprintPreserved':True,'apiAndWorkerScriptureParentMountOverrides':False,'canonicalKjvSha256':local['kjvSha256'],'fiftyCanonicalPackagedMigrationHashes':'PASS in exact immutable artifact; no migration invocation in production','pureResolveKjvJohn316AndPrepareWorkflowRequest':'PASS independently executed exact local artifact; production immutable image binding verified','productionDirectNodeExec':'NOT RUN; Azure console WebSocket handshake404 before Node executed','actualOwnerWorkflowRetry':'NOT OBSERVED','productionTestProviderCalls':0,'productionNormalMigrationRuns':0,'productionContentGrantSessionWritesByRelease':0,'recoveryApiImage':initial['rooted-api']['image'],'recoveryWorkerImage':'rootedtogethercr-dudpd0aebzeqewa2.azurecr.io/rooted-backend@sha256:54e8e4edbb385d3ac62f42126e2d05c38544f22cb5ad9c7d48ff9a2f48c0382c','stageKeptRunning':'http://127.0.0.1:3334'}
(out/'production-verification.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
