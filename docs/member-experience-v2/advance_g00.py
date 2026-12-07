import datetime
import json
from pathlib import Path

root = Path(__file__).parent
path = root / 'completion.json'
data = json.loads(path.read_text())
gate = data['gates'][0]
for criterion in gate['criteria']:
    if criterion['id'] in ('G00.A05', 'G00.U01'):
        criterion['status'] = 'VERIFIED'
        criterion['evidence'] = [{'path': 'gates/G00/OWNER-ACCESS.md', 'result': 'PASS owner actual access plus deployed health/protection/version/regression evidence in RELEASE.md'}]
gate['status'] = 'COMPLETE'
for deployment in gate['deployments']:
    deployment['requiredDeploymentVerified'] = True
    deployment['note'] = 'Verified protected release; owner authenticated report access confirmed'
gate['blockers'] = []
data['gates'][1]['status'] = 'IN_PROGRESS'
data['currentGate'] = 'G01'
data['updatedAtUtc'] = datetime.datetime.now(datetime.timezone.utc).isoformat()
data['verifiedImplementationPercent'] = round(sum(g['weight'] * sum(c['status'] == 'VERIFIED' for c in g['criteria']) / len(g['criteria']) for g in data['gates']), 1)
data['deployedCompletionPercent'] = sum(g['weight'] for g in data['gates'] if g['status'] == 'COMPLETE' and all(d['requiredDeploymentVerified'] for d in g['deployments']))
data['deploymentCount'] = sum(g['status'] == 'COMPLETE' for g in data['gates'])
data['nextAction'] = 'Implement, verify and deploy G01 protected interactive gallery; consolidate versioned owner design approval before G02.'
data['tests']['ownerProductionAccess'] = 'PASS explicit owner confirmed deployed report loads after sign-in'
data['tests']['notRun'] = ['hosted CI', 'full integration/e2e suites (not claimed)']
path.write_text(json.dumps(data, indent=2))
print('G00 COMPLETE; G01 IN_PROGRESS; fixed weight progress updated.')
