import importlib.util,pathlib,sys,json,datetime
sys.dont_write_bytecode=True
out=pathlib.Path(__file__).parent
spec=importlib.util.spec_from_file_location('g03_release_cloud',out.parents[3]/'gates/G03/production/cloud.py')
cloud=importlib.util.module_from_spec(spec);spec.loader.exec_module(cloud)
artifact=json.loads((out/'production-artifact.json').read_text())
report={'checkedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'proof':'Azure revision immutable image binding plus offline exact-artifact execution; R3 direct remote Node execution NOT RUN; previous Azure console WebSocket404 transport limitation','apps':{}}
for name in ['rooted-api','rooted-worker']:
 app=cloud.az('containerapp','show','-n',name,'-g',cloud.RG,'--query','{latest:properties.latestRevisionName,ready:properties.latestReadyRevisionName,containers:properties.template.containers[].{name:name,image:image,volumeMounts:volumeMounts,probes:probes[].{type:type,path:httpGet.path,port:httpGet.port}}}','-o','json')
 c=app['containers'][0];paths=[m['mountPath'] for m in c.get('volumeMounts') or []]
 assert app['latest']==app['ready']==name+'--cwschema-fix-1130'
 overlaps=lambda p,target:p.rstrip('/')=='' or p.rstrip('/')==target or target.startswith(p.rstrip('/')+'/') or p.startswith(target+'/')
 corpusOverridden=any(overlaps(p,'/app/backend/dist/scripture') for p in paths)
 assert not corpusOverridden
 assert c['image']==artifact['image']
 report['apps'][name]={'latest':app['latest'],'ready':app['ready'],'image':c['image'],'volumeMountPaths':paths,'scriptureOrParentMountOverride':False,'healthProbePaths':c.get('probes')}
(out/'production-immutable-bindings.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
