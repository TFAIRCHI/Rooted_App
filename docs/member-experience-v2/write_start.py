import json
from pathlib import Path
root=Path(__file__).parent
ledger=json.loads((root/'completion.json').read_text(encoding='utf-8'))
current=next(g for g in ledger['gates'] if g['id']==ledger['currentGate'])
production=ledger.get('homepageProduction')
production_summary=(f"G03 homepage builder {production['status']}; migration050 and exact API/frontend artifacts verified. Real pilot publication: {production['pilotPublication']}. Read gates/G03/PRODUCTION-RELEASE.md for deployment/recovery evidence." if production else "G02 foundation API/frontend g02-foundation-1128, migration049 verified, all new modules OFF, approved G01.1 mobile preview retained. Read gates/G02/r3/PRODUCTION-RELEASE.md for immutable digests/recovery.")
production_summary=ledger.get('productionTransition',production_summary)
if current['id']=='G04':
    stage_production=next((release for release in reversed(current['deployments']) if release['environment']=='production'),None)
    if stage_production:
        production_summary=f"G04 images verified on {stage_production['apiRevision']} and {stage_production['frontendRevision']}. Victory Baptist homepage v2 was preserved. Current G04 gate status is {current['status']}. See gates/G04/PRODUCTION-ROLLOUT.md for release and recovery evidence."
incident=ledger.get('activeIncident')
incident_summary=(f"\nPriority maintenance record: {incident['id']} / {incident['status']}; {incident['worktree']} / {incident['branch']}; source {incident['sourceCommit']}. Evidence: {incident['evidence']}. See the current gate below.\n" if incident else '')
g03_complete=next(g for g in ledger['gates'] if g['id']=='G03')['status']=='COMPLETE'
dependency_summary=('G03 is COMPLETE after actual enabled publicationv2 and final maintenance verification. G04 is next; use gates/G04/RESUME-r5.md and its scoped role packets. The owner approved KJV 1769 redistribution in reference panes and share cards across churches. Browser-local progress is the master default.' if g03_complete else 'G02 is COMPLETE. G04 implementation waits for G03 completion, including real pilot administrator publication.')
source_summary=('Current verified maintenance source: C:/Users/tyler/Documents/Rooted_App_cowriter_fix_20261129 / fix/cowriter-upload-20261129 / bf8380a. Create the next G04 isolated worktree from the final committed maintenance context, preserving all current documents; do not start from an older G03 runtime. Archived G03 source context: C:/Users/tyler/Documents/Rooted_App_member_v2_g03.' if g03_complete else 'Gate G03 isolated implementation worktree C:/Users/tyler/Documents/Rooted_App_member_v2_g03; archived G00-G02 initiative worktree C:/Users/tyler/Documents/Rooted_App_member_v2_g00.')
if incident:
    source_summary=f"Current maintenance context: {incident['worktree']} / {incident['branch']}; follow its exact current candidate/release evidence. Archived G03 context: C:/Users/tyler/Documents/Rooted_App_member_v2_g03. The next gate uses a fresh worktree from the final committed maintenance context."
if not g03_complete and next(g for g in ledger['gates'] if g['id']=='G03').get('pilotEnabled'):
    dependency_summary='G03 pilot homepage publication v2 is live and independently verified. Co-Writer R3 deployment is verified. G03.U01 and G04 implementation await the owner retry outcome. Use gates/G04/RESUME-r4.md as the downstream handoff.'
if current['id']=='G04':
    source_summary="Current G04 worktree: C:/Users/tyler/Documents/Rooted_App_member_v2_g04 / initiative/member-v2-g04, based on acceptance commit ab4e5b2. R3 maintenance evidence remains in the isolated incident worktree."
if current['id']=='G05':
    production_summary=ledger.get('productionTransition', production_summary)
    dependency_summary="G04 is complete. Follow gates/G05/RESUME-r1.md and the G05 policy dependencies. Apply the approved G01.1 mobile baseline and continue only the authorized scope."
    source_summary="Use C:/Users/tyler/Documents/Rooted_App_member_v2_g04 / initiative/member-v2-g04 as the verified source for the next isolated gate."
text=f"""# Resume initiative

Current gate: {current['id']} {current['status']}. Progress {ledger['verifiedImplementationPercent']}% verified / {ledger['deployedCompletionPercent']}% deployed, {ledger['deploymentCount']}/18 gates. Fixed18-gate/109-criterion denominator unchanged.
{incident_summary}

Design decision: {ledger.get('latestDesignDecision',{}).get('version')} / {ledger.get('latestDesignDecision',{}).get('status')}; see design/APPROVAL-G01.1-MOBILE.md. Owner approved retained G01.1 plus mobile repair and requests remaining gates. G01.2 remains rejected/archived; do not reintroduce it. Current production: {production_summary}

Next: {ledger['nextAction']}

Read completion.json, DECISIONS.md, the current gate's scoped packet and applicable contracts. Images containing rejected G01.2 are invalid for promotion. D010 explicitly approved in gates/G02/r3/STAGING-APPROVAL.md; do not request repeat confirmation. Current artifact identities and recovery targets are in the maintenance release handoff. {dependency_summary} Unresolved policies apply only to their dependent gates; defaults explicitly permitted in master may be used and documented.

{source_summary} Main dirty source is preserved; mirror docs only. Specialist isolation and bounded tests mandatory. Reuse verified unchanged-source baseline results; record exact new artifact smoke. Local synthetic fixture authorization is not production owner sign-in proof. Existing MFA, platform grant, roles, provider configuration and member data protections are preserved; the worker image alignment is explicitly reviewed in the incident r2 packet. No new paid resources without authorization.
"""
(root/'START_HERE.md').write_text(text,encoding='utf-8')
print('Wrote current restart packet')
