import json
from pathlib import Path
root=Path(__file__).parent
ledger=json.loads((root/'completion.json').read_text(encoding='utf-8'))
current=next(g for g in ledger['gates'] if g['id']==ledger['currentGate'])
production=ledger.get('homepageProduction')
production_summary=(f"G03 homepage builder {production['status']}; migration050 and exact API/frontend artifacts verified. Real pilot publication: {production['pilotPublication']}. Read gates/G03/PRODUCTION-RELEASE.md for deployment/recovery evidence." if production else "G02 foundation API/frontend g02-foundation-1128, migration049 verified, all new modules OFF, approved G01.1 mobile preview retained. Read gates/G02/r3/PRODUCTION-RELEASE.md for immutable digests/recovery.")
production_summary=ledger.get('productionTransition',production_summary)
text=f"""# Resume initiative

Current gate: {current['id']} {current['status']}. Progress {ledger['verifiedImplementationPercent']}% verified / {ledger['deployedCompletionPercent']}% deployed, {ledger['deploymentCount']}/18 gates. Fixed18-gate/109-criterion denominator unchanged.

Design decision: {ledger.get('latestDesignDecision',{}).get('version')} / {ledger.get('latestDesignDecision',{}).get('status')}; see design/APPROVAL-G01.1-MOBILE.md. Owner approved retained G01.1 plus mobile repair and requests remaining gates. G01.2 remains rejected/archived; do not reintroduce it. Current production: {production_summary}

Next: {ledger['nextAction']}

Read completion.json, DECISIONS.md, contracts/homepage-v1.md, G03 own immutable task packet and G02r3 verified release for recovery. Images containing rejected G01.2 are invalid for promotion. The G03 candidate retains the approved preview and independently reviewed foundation. D010 explicitly approved in gates/G02/r3/STAGING-APPROVAL.md; do not request repeat confirmation. Promote only the final independently accepted G03 artifact pair recorded in its stage manifest. G02 is COMPLETE. G04 implementation waits for G03 completion, including real pilot administrator publication. Unresolved policies apply only to their dependent gates; defaults explicitly permitted in master may be used and documented.

Gate G03 isolated implementation worktree C:/Users/tyler/Documents/Rooted_App_member_v2_g03; archived G00-G02 initiative worktree C:/Users/tyler/Documents/Rooted_App_member_v2_g00; main dirty source preserved; mirror docs only. Specialist isolation and bounded tests mandatory. Reuse verified unchanged-source baseline results; record exact new artifact smoke. Local synthetic fixture authorization is not production owner sign-in proof. Existing MFA, platform grant, roles, worker/providers and member data preserved. No new paid resources without authorization.
"""
(root/'START_HERE.md').write_text(text,encoding='utf-8')
print('Wrote current restart packet')
