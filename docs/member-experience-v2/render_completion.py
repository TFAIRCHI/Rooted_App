"""Render the human report from the durable, fixed-denominator ledger."""
import json
from pathlib import Path
root=Path(__file__).parent
data=json.loads((root/'completion.json').read_text(encoding='utf-8'))
progress=round(sum(g['weight']*sum(c['status']=='VERIFIED' for c in g['criteria'])/len(g['criteria']) for g in data['gates']),1)
assert progress==data['verifiedImplementationPercent']
assert len(data['gates'])==18 and sum(g['weight'] for g in data['gates'])==100
assert sum(len(g['criteria']) for g in data['gates'])==109
current=next(g for g in data['gates'] if g['id']==data['currentGate'])
approval=data.get('latestDesignDecision',{})
lines=['# Completion report','',f"Updated UTC: {data['updatedAtUtc']}",f"Current gate: {current['id']} / {current['status']}",f"Branch: {data['branch']}; candidate source {data.get('candidateSourceCommit','unrecorded')}; preserved snapshot {data['sourceSnapshotCommit']}.",'',f"**Verified implementation: {progress:.1f}%; deployed completion: {data['deployedCompletionPercent']:.1f}%; completed gates: {data['deploymentCount']}/18.**",'',f"Design: {approval.get('version','unrecorded')} / {approval.get('status','unrecorded')}. G01.2 remains rejected and archived. See {approval.get('evidence','DECISIONS.md')}.",'','[Open Development Preview Center](https://rooted-together.com/admin/design-preview).','',f"Next exact action: {data['nextAction']}",'','| Gate | Weight | Status | Verified criteria | Owner |','|---|---:|---|---|---|']
for gate in data['gates']:
    verified=sum(c['status']=='VERIFIED' for c in gate['criteria'])
    lines.append(f"| {gate['id']} | {gate['weight']} | {gate['status']} | {verified}/{len(gate['criteria'])} | {gate['owner']} |")
lines+=['','G00 and G01 are protected preview releases. No production V2 pilot feature is credited as activated. G02 requires approved staging/equivalent and verified production release; prior rejected-preview artifacts cannot be promoted.','',f"G01.1 mobile repair: {data.get('mobileGameRepair',{}).get('status','unrecorded')}; gates/G01/mobile-review/RELEASE.md.",'','Tests and verification:']
lines += [f'- {name}: {result}' for name,result in data['tests'].items()]
lines+=['','Release evidence: gates/G00/RELEASE.md, gates/G01/RELEASE.md, gates/G01/rollback/RELEASE.md, gates/G01/mobile-review/RELEASE.md and current gates/G02/r3. Historical release entries are retained; current completion.json and START_HERE.md control restart.','','Remaining: G02-G17 production implementation and verified releases; D010 staging equivalent is approved; downstream brand/translation/privacy/permission decisions remain explicit. No scope waived or denominator changed.']
(root/'COMPLETION.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
print(f'Rendered completion: {progress:.1f}% verified; {data["deploymentCount"]}/18 completed gates.')
