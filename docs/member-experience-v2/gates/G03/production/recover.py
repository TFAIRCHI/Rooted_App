import json
from cloud import az,ROOT,RG
prior=json.loads((ROOT/'preflight-cloud.json').read_text())
r=az('containerapp','update','-n','rooted-api','-g',RG,'--set-env-vars','ROOTED_MEMBER_V2_ENABLED=false','ROOTED_MEMBER_V2_PILOT_CHURCH_IDS=[]','--image',prior['rooted-api']['image'],'--revision-suffix','g03-recovery-1128','-o','json');print('Recovery API requested '+r['properties']['latestRevisionName'])
r=az('containerapp','update','-n','rooted-frontend-centralus','-g',RG,'--image',prior['rooted-frontend-centralus']['image'],'--revision-suffix','g03-recovery-1128','-o','json');print('Recovery frontend requested '+r['properties']['latestRevisionName'])
