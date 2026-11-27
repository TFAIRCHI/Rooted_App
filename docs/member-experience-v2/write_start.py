import json
from pathlib import Path
root=Path(__file__).parent
ledger=json.loads((root/'completion.json').read_text(encoding='utf-8'))
current=next(g for g in ledger['gates'] if g['id']==ledger['currentGate'])

if ledger.get('mobileGameRepair',{}).get('status')=='DEPLOYED_VERIFIED':
    (root/'START_HERE.md').write_text("""# Resume initiative — G01.1 mobile games repaired

Owner selected G01.1 rollback, then reported Bible Games unreadable/unplayable in built-in Mobile view. Scoped responsive repair deployed and verified; see gates/G01/mobile-review/RELEASE.md, REVIEW.md and completion.json. All six retain original G01.1 gameplay and source. Release built from isolated b272c0c plus seven CSS files only; source3d09d185. Current API remains original G01.1; frontend now mobile repair. Access/MFA/worker/member data unchanged; no production049 migration.

Broader rollout remains held for design review. G01.2 remains rejected/archived; this repair is not approval of G01.2 or G02. Prior G02 artifacts are invalid for promotion and must be rebuilt/restaged. D010 approval remains unresolved. Read ledger, DECISIONS and current release before further work. Main dirty app source preserved; authoritative initiative worktree Rooted_App_member_v2_g00; clean mobile release context Rooted_App_g011_mobile_release. Mirror docs only to main. Preserve specialist boundaries and testing budgets. Local authorized QA fixture is synthetic, not production owner sign-in evidence.
""",encoding='utf-8')
    print('Wrote mobile repair restart packet'); raise SystemExit(0)

if ledger.get('latestDesignDecision',{}).get('status')=='ROLLED_BACK_TO_G01.1':
    (root/'START_HERE.md').write_text("""# Resume initiative â€” G01.1 restored

Owner selected G01.1 rollback. Both original immutable images are restored at /admin/design-preview, Healthy/latestReady/100%. Rollback COMPLETE; see gates/G01/rollback/RELEASE.md. Access/MFA/worker/member data unchanged; no production049 migration.

Current work remains on hold pending owner direction about remaining refinement expectations. G01.2 is rejected, archived and no longer served; source preview restored from b272c0c. Do not reintroduce it or treat rollback permission as renewed design/rollout approval. Original G01.1 approval remains preserved.

G02 code exists locally, but its prior images contain rejected preview and are INVALIDATED for promotion. Rebuild/restage from restored source before any renewed proposal; D010 staging-equivalent approval still required. Read completion.json/latest decision, rollback RELEASE, design/REJECTION-G01.2.md and G02/CANDIDATE.json. Preserve original main dirty source; authoritative initiative worktree Rooted_App_member_v2_g00. No further deployment until owner direction.
""",encoding='utf-8')
    print('Wrote verified rollback restart packet'); raise SystemExit(0)
if ledger.get('latestDesignDecision',{}).get('status')=='REJECTED':
    (root/'START_HERE.md').write_text("""# Resume initiative â€” owner rejected current preview

Current gate G01 BLOCKED. Deployed G01.2 was explicitly rejected. Further rollout, G02 promotion and staging approval request are on hold; source/evidence preserved. No rollback executed yet.

NEXT: owner selects previous G01.1 gallery or G00 report-only restoration. See design/REJECTION-G01.2.md and gates/G01/refinement/RELEASE.md for immutable rollback images. Keep existing platform access/MFA, worker, member experience and church records intact. Verify selected restoration; seek renewed design approval before dependent implementation resumes. Staging approval alone cannot override this design rejection.

G02 exists only as a local candidate; production049 has not run. Prior G01.1 approval is historical. Do not mark G01 complete based on that older approval while current design is rejected. completion.json is authoritative. Current isolated worktree C:/Users/tyler/Documents/Rooted_App_member_v2_g00; main dirty app source preserved, initiative docs mirrored.
""",encoding='utf-8')
    print('Wrote rejection/rollback decision restart packet'); raise SystemExit(0)

text=f"""# Resume initiative

Current gate: {ledger['currentGate']} {current['status']}. G00 and G01.1 COMPLETE; owner approval in design/APPROVAL-G01.1.md. Progress {ledger['verifiedImplementationPercent']}% verified / {ledger['deployedCompletionPercent']}% deployed, {ledger['deploymentCount']}/18 gates. Fixed18-gate/109-criterion denominator unchanged.

Next: {ledger['nextAction']}

Protected preview: https://rooted-together.com/admin/design-preview. G01.2 applies explicit owner-requested simple wording, one-task screens and short Help. Original approved G01.1 source/manifests/captures retained. No general member modules or live-data simulations authorized in preview. Existing platform subject grant and MFA preserved.

Read completion.json, DECISIONS.md and current gates/G02/HANDOFF.md, TASK-r2.md, RELEASE.md, CANDIDATE.json, SECURITY-CANDIDATE.md and STAGING-EQUIVALENT-PROPOSAL.md. G01.1 approval and G01.2 refinement artifacts remain preserved. G02 disabled candidate is verified locally; D010 staging-equivalent approval was explicitly requested and prevents production promotion. D002-D006 downstream policies and D011 later UX defect remain mapped; no scope waived.

Authoritative worktree C:/Users/tyler/Documents/Rooted_App_member_v2_g00, branch initiative/member-v2-g00. Main dirty source preserved; mirror initiative docs only. Restart by reconciling Git/deployment, then current scoped packets/contracts, not full history. Specialist ownership and bounded tests remain required. Local fixture3312 simulates authorization only; never claim it verifies production owner identity. Release and rollback artifacts in gates/G01/RELEASE.md and refinement release when recorded.
"""
(root/'START_HERE.md').write_text(text,encoding='utf-8')
print('Wrote current restart packet')
