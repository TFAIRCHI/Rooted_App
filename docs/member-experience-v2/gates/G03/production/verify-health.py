import sys,json,datetime
from cloud import az,ROOT,RG
out={'checkedAtUtc':datetime.datetime.now(datetime.timezone.utc).isoformat()}
for name in (['rooted-api'] if sys.argv[1]=='backend' else ['rooted-api','rooted-frontend-centralus']):
 p=az('containerapp','show','-n',name,'-g',RG,'--query','properties.{latest:latestRevisionName,ready:latestReadyRevisionName,traffic:configuration.ingress.traffic}','-o','json');r=az('containerapp','revision','show','-n',name,'-g',RG,'--revision',name+'--g03-homepage-r2-1128','--query','properties.{health:healthState,running:runningState,active:active,replicas:replicas}','-o','json');out[name]={'app':p,'revision':r,'ready':p['latest']==p['ready']==name+'--g03-homepage-r2-1128' and r['health']=='Healthy' and r['active'] and r['replicas']==1 and p['traffic']==[{'latestRevision':True,'weight':100}]}
(ROOT/('r2-'+sys.argv[1]+'-health.json')).write_text(json.dumps(out,indent=2),encoding='utf-8');print(json.dumps(out))
