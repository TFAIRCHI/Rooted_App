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
    f"Current gate: {data['currentGate']} — {data['gates'][0]['status']}",
    'Branch: initiative/member-v2-g00; candidate source bb7a995; preserved snapshot5a4a33f.', '',
    f"**Verified implementation: {progress:.1f}%; deployed completion: {data['deployedCompletionPercent']:.1f}%; completed gates: {data['deploymentCount']}/18.**", '',
    'Technical rollout: G00 protected production preview API and frontend deployed and Healthy. Required owner access verification pending; no gate deployment credit yet. No member pilot features enabled; no staging release.', '',
    '[Open Development Preview Center](https://rooted-together.com/admin/design-preview).', '',
    f"Next exact action: {data['nextAction']}", '',
    '| Gate | Weight | Status | Verified criteria | Owner | Release |',
    '|---|---:|---|---|---|---|',
]
for gate in data['gates']:
    verified = sum(c['status'] == 'VERIFIED' for c in gate['criteria'])
    release = 'protected preview; owner check pending' if gate['id'] == 'G00' else 'none'
    lines.append(f"| {gate['id']} | {gate['weight']} | {gate['status']} | {verified}/{len(gate['criteria'])} | {gate['owner']} | {release} |")
lines += ['', 'Delivered: repository/cloud inventory, frozen ledger/26-role registry/scoped packets, deployed protected discovery center, one immutable platform access binding independent of church roles. Existing church roles and member functionality preserved.', '',
          'Tests and verification:']
lines += [f'- {name}: {result}' for name, result in data['tests'].items()]
lines += ['', 'Pending: actual owner sign-in/MFA report-access observation. Account authorization and assignment are resolved. D002–D006 downstream policy work remains mapped; no scope waived.', '',
          'Recent rollout: API/frontend v2-g00-preview-1126 Healthy, one replica each, latestReady and100% traffic. Worker unchanged/Healthy. Digests and prior compatible images in gates/G00/RELEASE.md. No rollback invoked.', '',
          'Remaining: G00 final access evidence; G01–G17 full scope. Independent design research and95 unapproved screen/state entries are preparation only; no G01 implementation or owner design approval.']
(root / 'COMPLETION.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')
print(f'Rendered completion: {progress:.1f}% verified; {data["deploymentCount"]}/18 completed gates.')
