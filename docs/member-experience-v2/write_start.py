import json
from pathlib import Path
root=Path(__file__).parent
ledger=json.loads((root/'completion.json').read_text(encoding='utf-8'))
current=next(g for g in ledger['gates'] if g['id']==ledger['currentGate'])
text=f"""# Resume initiative

Current gate: {ledger['currentGate']} {current['status']}. G00 and G01.1 COMPLETE; owner approval in design/APPROVAL-G01.1.md. Progress {ledger['verifiedImplementationPercent']}% verified / {ledger['deployedCompletionPercent']}% deployed, {ledger['deploymentCount']}/18 gates. Fixed18-gate/109-criterion denominator unchanged.

Next: {ledger['nextAction']}

Protected preview: https://rooted-together.com/admin/design-preview. G01.2 applies explicit owner-requested simple wording, one-task screens and short Help. Original approved G01.1 source/manifests/captures retained. No general member modules or live-data simulations authorized in preview. Existing platform subject grant and MFA preserved.

Read completion.json, DECISIONS.md and current gates/G02/HANDOFF.md, TASK-r2.md, RELEASE.md, CANDIDATE.json, SECURITY-CANDIDATE.md and STAGING-EQUIVALENT-PROPOSAL.md. G01.1 approval and G01.2 refinement artifacts remain preserved. G02 disabled candidate is verified locally; D010 staging-equivalent approval was explicitly requested and prevents production promotion. D002-D006 downstream policies and D011 later UX defect remain mapped; no scope waived.

Authoritative worktree C:/Users/tyler/Documents/Rooted_App_member_v2_g00, branch initiative/member-v2-g00. Main dirty source preserved; mirror initiative docs only. Restart by reconciling Git/deployment, then current scoped packets/contracts, not full history. Specialist ownership and bounded tests remain required. Local fixture3312 simulates authorization only; never claim it verifies production owner identity. Release and rollback artifacts in gates/G01/RELEASE.md and refinement release when recorded.
"""
(root/'START_HERE.md').write_text(text,encoding='utf-8')
print('Wrote current restart packet')
