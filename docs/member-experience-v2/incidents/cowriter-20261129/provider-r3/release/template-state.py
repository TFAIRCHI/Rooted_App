"""Read-only configuration fingerprints, with no environment values or secret output."""
import importlib.util,pathlib,sys,json,copy,datetime
sys.dont_write_bytecode=True
out=pathlib.Path(__file__).parent
spec=importlib.util.spec_from_file_location('g03_release_cloud',out.parents[3]/'gates/G03/production/cloud.py')
cloud=importlib.util.module_from_spec(spec);spec.loader.exec_module(cloud)
mode=sys.argv[1];assert mode in ['preflight','postdeploy']
report={'checkedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat(),'apps':{}}
for name in ['rooted-api','rooted-worker']:
 app=cloud.az('containerapp','show','-n',name,'-g',cloud.RG,'-o','json');p=app['properties'];t=copy.deepcopy(p['template']);c=t['containers'][0]
 t.pop('revisionSuffix',None);c.pop('image',None)
 report['apps'][name]={'templateExceptImageRevisionHash':cloud.digest(t),'configurationHash':cloud.digest(p['configuration']),'identityHash':cloud.digest(app.get('identity')),'envHash':cloud.digest(c.get('env',[])),'command':c.get('command'),'args':c.get('args'),'scale':t.get('scale'),'activeRevisionsMode':p['configuration'].get('activeRevisionsMode')}
if mode=='postdeploy':assert report['apps']==json.loads((out/'template-preflight.json').read_text())['apps']
(out/('template-'+mode+'.json')).write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
