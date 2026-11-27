"""Regenerate the human report from the durable gate ledger."""
import json
from pathlib import Path

root = Path(__file__).parent
data = json.loads((root / 'completion.json').read_text(encoding='utf-8'))
progress = round(sum(g['weight'] * sum(c['status'] == 'VERIFIED' for c in g['criteria']) / len(g['criteria']) for g in data['gates']), 1)
assert progress == data['verifiedImplementationPercent']
assert len(data['gates']) == 18 and sum(g['weight'] for g in data['gates']) == 100
lines = [
    '# Completion report', '',
    f"Updated UTC: {data['updatedAtUtc']}",
    f"Current gate: {data['currentGate']} â€” {next(g['status'] for g in data['gates'] if g['id'] == data['currentGate'])}",
    f"Branch: initiative/member-v2-g00; candidate source {data.get('candidateSourceCommit','bb7a995')}; preserved snapshot5a4a33f.", '',
    f"**Verified implementation: {progress:.1f}%; deployed completion: {data['deployedCompletionPercent']:.1f}%; completed gates: {data['deploymentCount']}/18.**", '',
    'G01.1 restored and verified at owner request. G01.2 rejected and rolled back. Further rollout remains on hold; G02 is local only and its prior artifacts must be rebuilt before promotion.', '',
    f"G01.1 mobile game repair: {data.get('mobileGameRepair',{}).get('status','not started')}; see gates/G01/mobile-review/RELEASE.md.", '',
    '[Open Development Preview Center](https://rooted-together.com/admin/design-preview).', '',
    f"Next exact action: {data['nextAction']}", '',
    '| Gate | Weight | Status | Verified criteria | Owner | Release |',
    '|---|---:|---|---|---|---|',
]
for gate in data['gates']:
    verified = sum(c['status'] == 'VERIFIED' for c in gate['criteria'])
    release = 'verified protected report' if gate['id'] == 'G00' else 'G01.1 verified and approved; refinement '+gate.get('refinement',{}).get('status','unrecorded') if gate['id'] == 'G01' and gate['deployments'] else 'none'
    lines.append(f"| {gate['id']} | {gate['weight']} | {gate['status']} | {verified}/{len(gate['criteria'])} | {gate['owner']} | {release} |")
lines += ['', 'Delivered: repository/cloud inventory, frozen ledger/26-role registry/scoped packets, deployed protected discovery center, one immutable platform access binding independent of church roles. Existing church roles and member functionality preserved.', '',
          'Tests and verification:']
lines += [f'- {name}: {result}' for name, result in data['tests'].items()]
lines += ['', 'D013 requested rollback COMPLETE: original G01.1 images restored. Remaining refinement direction and D010 staging decision unresolved; no scope waived.', '',
          'Release evidence: gates/G01/RELEASE.md records accepted G01.1; gates/G01/refinement records the owner-directed G01.2 checks and release when verified. Worker and public member experience preserved. No rollback invoked.', '',
          'Remaining: finish owner-directed refinement and G02â€“G17 full production scope. Six isolated specialist game/editor prototypes are not counted as production game releases. Required staging and owner policy decisions cannot be silently bypassed.']
(root / 'COMPLETION.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')
print(f'Rendered completion: {progress:.1f}% verified; {data["deploymentCount"]}/18 completed gates.')
