import json
from pathlib import Path

root = Path(__file__).parent
ledger = json.loads((root / 'completion.json').read_text(encoding='utf-8'))
(root / 'START_HERE.md').write_text(f'''# Resume initiative

Current gate: G01 DEPLOYED_PENDING_VERIFICATION. G00 COMPLETE after owner authenticated report access. Progress: {ledger['verifiedImplementationPercent']}% verified, {ledger['deployedCompletionPercent']}% deployed completion; {ledger['deploymentCount']}/18 completed gates. Fixed18-gate/109-criterion baseline unchanged.

Live gallery: https://rooted-together.com/admin/design-preview — G01.1, release v2-g01-gallery-20261127-1, source b272c0ca4b357ce4db4753b668e7a26544e83600. API/frontend v2-g01-gallery-1127 Healthy/latestReady/100% traffic; worker unchanged. No member features, live records, notifications, schema or extra resources changed. Existing one-subject platform binding and MFA preserved.

NEXT: owner reviews G01.1 and explicitly approves all mandatory scopes or supplies consolidated changes. D009 blocks G01.A06/G02. General continuation or G00 access verification is not design approval. On approval, retain verified artifacts, record versioned approval, close G01, update ledger, then proceed to approved/unblocked G02. Do not pass unresolved downstream policy/deployment decisions silently.

Read completion.json, DECISIONS.md, gates/G01/REVIEW.md, RELEASE.md, EVIDENCE.md, HANDOFF.md and design/manifests/G01.1.json. All95 screen/state entries remain unapproved. Source/capture hashes fixed. Six fresh-context game specialists completed own typed simulations/editors; independent SECURITY/VISUAL-QA passed within recorded limits.

Evidence:14 exact-artifact browser cases and six scores500/800/750/833/667/667; six edited playable previews;11-screen axe zero violations;320–1920 and200% text scaling/keyboard; local-only voice guards; version/privacy/source workflow. Root lint/typecheck/build and targeted backend tests passed. Production signed-out protection/API401/health/version/old reader/auth flags passed. No hosted CI/full repeated app suite/manual physical-device or screen-reader claim.

Authoritative isolated worktree C:/Users/tyler/Documents/Rooted_App_member_v2_g00 on initiative/member-v2-g00. Original main source/dirty changes preserved; initiative docs mirrored. Restart from these durable files, reconcile Git/Azure first, then use only current scoped packets/contracts, not all history. Recovery: accepted G00 images/digests in G01/RELEASE.md. No rollback invoked.
''', encoding='utf-8')
print('Wrote concise current restart packet.')
