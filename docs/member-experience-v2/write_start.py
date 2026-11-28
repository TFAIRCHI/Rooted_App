import json
from pathlib import Path
root=Path(__file__).parent
ledger=json.loads((root/'completion.json').read_text(encoding='utf-8'))
current=next(g for g in ledger['gates'] if g['id']==ledger['currentGate'])
text=f"""# Resume initiative

Current gate: {current['id']} {current['status']}. Progress {ledger['verifiedImplementationPercent']}% verified / {ledger['deployedCompletionPercent']}% deployed, {ledger['deploymentCount']}/18 gates. Fixed18-gate/109-criterion denominator unchanged.

Design decision: {ledger.get('latestDesignDecision',{}).get('version')} / {ledger.get('latestDesignDecision',{}).get('status')}; see design/APPROVAL-G01.1-MOBILE.md. Owner approved retained G01.1 plus mobile repair and requests remaining gates. G01.2 remains rejected/archived; do not reintroduce it. Current protected production preview: original G01.1 API plus g011-mobile-1127 frontend. No production049 migration or G02 promotion yet unless current release evidence says otherwise.

Next: {ledger['nextAction']}

Read completion.json, DECISIONS.md, current gates/G02/TASK-r3.md and r3 artifacts, foundation-v1 contract and own scoped packet. Prior G02 images containing rejected G01.2 are invalid for promotion. Current rebuild retains approved preview and unchanged independently reviewed foundation. D010 requires an explicitly approved staging equivalent; do not infer it from general continuation/design approval. D002-D006 unresolved policies apply only to their dependent gates; defaults explicitly permitted in master may be used and documented. No G03 implementation until G02 COMPLETE; independent read-only G03 research allowed.

Authoritative initiative worktree C:/Users/tyler/Documents/Rooted_App_member_v2_g00; main dirty source preserved; mirror docs only. Specialist isolation and bounded tests mandatory. Reuse verified unchanged-source baseline results; record exact new artifact smoke. Local synthetic fixture authorization is not production owner sign-in proof. Existing MFA, platform grant, roles, worker/providers and member data preserved. No new paid resources without authorization.
"""
(root/'START_HERE.md').write_text(text,encoding='utf-8')
print('Wrote current restart packet')
