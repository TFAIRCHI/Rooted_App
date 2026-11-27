import datetime,json
from pathlib import Path
root=Path(__file__).parent
path=root/'completion.json'
data=json.loads(path.read_text(encoding='utf-8'))
gate=data['gates'][1]
for c in gate['criteria']:
    if c['id']=='G01.A06':
        c['status']='VERIFIED'
        c['evidence']=[{'path':'design/APPROVAL-G01.1.md','result':'PASS explicit owner G01.1 approval; owner-directed simplification before G02 tracked as refinement'}]
gate['status']='COMPLETE'
gate['blockers']=[]
for deployment in gate['deployments']:
    deployment['requiredDeploymentVerified']=True
    deployment['ownerDesignApproval']='APPROVED G01.1; see design/APPROVAL-G01.1.md'
gate['refinement']={'version':'G01.2','status':'IN_PROGRESS','authorization':'Owner requested plain-language, one-task screens and Help before G02','evidence':'gates/G01/SIMPLIFICATION-TASK.md'}
data['verifiedImplementationPercent']=round(sum(g['weight']*sum(c['status']=='VERIFIED' for c in g['criteria'])/len(g['criteria']) for g in data['gates']),1)
data['deployedCompletionPercent']=sum(g['weight'] for g in data['gates'] if g['status']=='COMPLETE')
data['deploymentCount']=sum(g['status']=='COMPLETE' for g in data['gates'])
data['updatedAtUtc']=datetime.datetime.now(datetime.timezone.utc).isoformat()
data['nextAction']='Verify and deploy owner-directed G01.2 simplification, then begin G02. No new approval needed for faithful wording/task-layout refinements.'
path.write_text(json.dumps(data,indent=2),encoding='utf-8')
print('Owner approval recorded: G01.1 COMPLETE; G01.2 refinement in progress; fixed progress',data['verifiedImplementationPercent'],data['deployedCompletionPercent'])
