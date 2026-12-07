"""Consolidate already captured evidence; no cloud, provider, or database calls."""
import pathlib,json,datetime
out=pathlib.Path(__file__).parent
read=lambda n:json.loads((out/n).read_text(encoding='utf-8-sig'))
initial=read('production-preflight-cloud.json');api=read('production-postdeploy-cloud.json');final=read('worker-postdeploy-cloud.json');worker=read('worker-postdeploy.json');old=read('worker-preflight.json');bindings=read('production-immutable-bindings.json');artifact=read('production-artifact.json');local=read('artifact-verification.json');logs=read('worker-log-health.json');smoke=read('production-postdeploy-smoke.json');baseline=read('production-preflight-smoke.json')
assert final['rooted-api']['image']==final['rooted-worker']['image']==artifact['image']
assert final['rooted-api']['latest']==final['rooted-api']['ready']=='rooted-api--cwschema-fix-1130'
assert final['rooted-api']['traffic']==[{'latestRevision':True,'weight':100}]
assert final['rooted-api']['envHash']==initial['rooted-api']['envHash']
assert final['rooted-api']['rawPreviewSettingFingerprint']==initial['rooted-api']['rawPreviewSettingFingerprint']
assert final['rooted-api']['templateHash']==api['rooted-api']['templateHash']
for name in ['rooted-frontend-centralus','job']:
 for field in ['image','envHash','templateHash']:assert final[name][field]==initial[name][field]
for field in ['templateExceptImageRevisionHash','configurationHash','identityHash','envHash','command','args','scale']:assert worker[field]==old[field]
active=[r for r in worker['revisions'] if r['active'] and r['replicas']>0];assert len(active)==1 and active[0]['name']==worker['latest']==worker['ready']=='rooted-worker--cwschema-fix-1130' and active[0]['health']=='Healthy' and active[0]['replicas']==1
for b in bindings['apps'].values():assert b['image']==artifact['image'] and b['scriptureOrParentMountOverride'] is False and b['volumeMountPaths']==[]
assert local['status']==logs['status']==smoke['status']=='PASS'
assert len(local['migrations'])==50 and local['resolveKjvJohn316'] and local['prepareWorkflowRequest'] and local['providerCalls']==0
assert smoke['publicHomepage']==baseline['publicHomepage']
probe=read('../fixed-result.json');original=read('../initial-result.json')
assert read('template-postdeploy.json')['apps']==read('template-preflight.json')['apps']
assert read('../budget.json')['calls']==['initial','fixed']
assert original['httpStatus']==400 and original['error']['code']=='invalid_json_schema'
assert probe['httpStatus']==200 and probe['responseStatus']=='incomplete' and probe['maxOutputTokens']==32 and probe['usage']['total_tokens']==1455
assert artifact['sourceFreeze']=='1f5fa13733bb7036a0e45c4076e9fefbcc0ed3a7' and artifact['localImageId']=='sha256:944b4c550b7fe63cd192bb40661f0adfcd1159f13189bdfdfbbc4b2ec670d1fe'
assert all(local[k] for k in ['allThreeFreshDaySchemaVariantsNoOneOf','cachedPreparedSchemaAdaptedAtSubmission','cachedInputAndSchemaUnchanged','untypedUnionFailsClosed','finalArtifactSchemaEqualsActualAcceptedProviderProbe'])
report={'status':'DEPLOYMENT_VERIFIED','r3SchemaAdapterExactArtifact':'PASS fresh threevariants/cachedsubmission/untypedfailclosed/inputunchanged','finalSchemaEqualsActualAcceptedProviderProbe':True,'additionalProviderCallsByRelease':0,'boundedProviderValidationRequests':2,'providerValidationResults':{'initial':'provider-r3/initial-result.json: HTTP400 invalid_json_schema oneOf not permitted','fixed':'provider-r3/fixed-result.json: HTTP200 accepted, incomplete at intentional32-output-token cap','acceptedProbeUsageTotalTokens':probe['usage']['total_tokens']},'checkedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'sourceFreeze':artifact['sourceFreeze'],'registryImage':artifact['image'],'localImageId':artifact['localImageId'],'apiRevision':final['rooted-api']['ready'],'apiHealthyLatestReady100Percent':True,'workerRevision':worker['ready'],'workerHealthyLatestReadyOnlyOneActiveReplica':True,'workerTechnicalCrashMarkers':0,'apiEnvCanonicalPreviewSettingPreserved':True,'workerFullTemplateExceptImageRevisionConfigurationIdentityEnvCommandScalePreserved':True,'frontendPersistentMigrationJobUnchanged':True,'publicDtoSnapshotBindingVersion2ConfigurationThemeFingerprintPreserved':True,'apiAndWorkerScriptureParentMountOverrides':False,'canonicalKjvSha256':local['kjvSha256'],'fiftyCanonicalPackagedMigrationHashes':'PASS in exact immutable artifact; no migration invocation in production','pureResolveKjvJohn316AndPrepareWorkflowRequest':'PASS independently executed exact local artifact; production immutable image binding verified','productionDirectNodeExec':'NOT RUN for R3; previous Azure console WebSocket404 transport limitation, no retry loop','actualOwnerWorkflowRetry':'NOT OBSERVED','deploymentSmokeProviderCalls':0,'productionNormalMigrationRuns':0,'productionContentGrantSessionWritesByRelease':0,'cachedOwnerFailedRun':'PRESERVED; no SQL/job/retry action by RELEASE','recoveryApiImage':initial['rooted-api']['image'],'recoveryWorkerImage':initial['rooted-worker']['image'],'stageKeptRunning':'http://127.0.0.1:3334'}
(out/'production-verification.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
