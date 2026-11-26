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
    f"Current gate: {data['currentGate']} — {next(g['status'] for g in data['gates'] if g['id'] == data['currentGate'])}",
    'Branch: initiative/member-v2-g00; candidate source bb7a995; preserved snapshot5a4a33f.', '',
    f"**Verified implementation: {progress:.1f}%; deployed completion: {data['deployedCompletionPercent']:.1f}%; completed gates: {data['deploymentCount']}/18.**", '',
    'G00 protected production preview verified, including explicit owner authenticated access. G01 gallery in progress. No member pilot production features enabled; no staging release.', '',
    '[Open Development Preview Center](https://rooted-together.com/admin/design-preview).', '',
    f"Next exact action: {data['nextAction']}", '',
    '| Gate | Weight | Status | Verified criteria | Owner | Release |',
    '|---|---:|---|---|---|---|',
]
for gate in data['gates']:
    verified = sum(c['status'] == 'VERIFIED' for c in gate['criteria'])
    release = 'verified protected preview' if gate['id'] == 'G00' else 'none'
    lines.append(f"| {gate['id']} | {gate['weight']} | {gate['status']} | {verified}/{len(gate['criteria'])} | {gate['owner']} | {release} |")
lines += ['', 'Delivered: repository/cloud inventory, frozen ledger/26-role registry/scoped packets, deployed protected discovery center, one immutable platform access binding independent of church roles. Existing church roles and member functionality preserved.', '',
          'Tests and verification:']
lines += [f'- {name}: {result}' for name, result in data['tests'].items()]
lines += ['', 'Pending: G01 complete gallery verification/deployment and explicit versioned owner design approval. D002–D006 downstream policy work remains mapped; no scope waived.', '',
          'Recent rollout: API/frontend v2-g00-preview-1126 Healthy, one replica each, latestReady and100% traffic. Worker unchanged/Healthy. Digests and prior compatible images in gates/G00/RELEASE.md. No rollback invoked.', '',
          'Remaining: G01–G17 full scope.95 screen/state manifest entries remain unapproved. Six isolated game specialists and ORCH are implementing the G01 gallery; no production member feature implementation before approval.']
(root / 'COMPLETION.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')
print(f'Rendered completion: {progress:.1f}% verified; {data["deploymentCount"]}/18 completed gates.')
