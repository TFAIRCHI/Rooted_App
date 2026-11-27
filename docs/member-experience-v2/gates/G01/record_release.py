import datetime
import json
from pathlib import Path

root = Path(__file__).resolve().parents[2]
evidence = root / 'gates/G01/evidence'
checks = {}
for name in ['interaction-artifact-capture-repair.json', 'interaction-final-workflow-artifact.json']:
    report = json.loads((evidence / name).read_text(encoding='utf-8'))
    assert not report['pageErrors']
    for result in report['results']:
        assert result['status'] == 'PASS', result
        checks[result['name']] = result['status']
assert len(checks) == 14
accessibility = json.loads((evidence / 'accessibility-results.json').read_text(encoding='utf-8'))
assert len(accessibility) == 11 and all(not r['violations'] for r in accessibility)
manifest_path = root / 'design/approval-manifest.json'
manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
assert len(manifest['screens']) == 95 and not manifest['approved']
manifest['deployment'] = {
    'environment':'production-protected-preview',
    'apiRevision':'rooted-api--v2-g01-gallery-1127',
    'frontendRevision':'rooted-frontend-centralus--v2-g01-gallery-1127',
    'apiDigest':'sha256:4775931534de01ca6feec88ce02b37e7ed7222b58614df88a4b83c814ba89568',
    'frontendDigest':'sha256:cbca138e8a14e94268097e644f53f27967b29d834e308bdca16634d3837997f6',
    'health':'Healthy; one replica each; latestReady and100% traffic',
    'ownerDesignApproval':'PENDING — explicit owner versioned action required',
}
manifest_path.write_text(json.dumps(manifest,indent=2),encoding='utf-8')
(root / 'design/manifests/G01.1.json').write_bytes(manifest_path.read_bytes())
ledger_path = root / 'completion.json'
ledger = json.loads(ledger_path.read_text(encoding='utf-8'))
ledger['updatedAtUtc'] = datetime.datetime.now(datetime.timezone.utc).isoformat()
gate = ledger['gates'][1]
gate['status'] = 'DEPLOYED_PENDING_VERIFICATION'
for criterion in gate['criteria']:
    if criterion['id'] == 'G01.A06':
        criterion['status'] = 'BLOCKED'
        criterion['evidence'] = [{'path':'gates/G01/REVIEW.md','result':'Gallery deployed and URL delivered; mandatory explicit owner G01.1 design approval pending'}]
    else:
        criterion['status'] = 'VERIFIED'
        criterion['evidence'] = [{'path':'gates/G01/EVIDENCE.md','result':'PASS exact artifact interactions, responsive/source/security/accessibility checks and protected deployment smoke; owner approval separately gated A06'}]
gate['deployments'] = [{**manifest['deployment'], 'url':manifest['reviewUrl'], 'version':manifest['releaseVersion'], 'requiredDeploymentVerified':False, 'technicalDeploymentVerified':True}]
gate['blockers'] = ['D009: explicit owner approval of deployed G01.1 design manifest']
ledger['currentGate'] = 'G01'
ledger['verifiedImplementationPercent'] = round(sum(g['weight']*sum(c['status']=='VERIFIED' for c in g['criteria'])/len(g['criteria']) for g in ledger['gates']),1)
ledger['deployedCompletionPercent'] = sum(g['weight'] for g in ledger['gates'] if g['status']=='COMPLETE')
ledger['deploymentCount'] = sum(g['status']=='COMPLETE' for g in ledger['gates'])
ledger['nextAction'] = 'Owner reviews protected G01.1 gallery and approves all mandatory manifest scopes or supplies consolidated changes. Do not start G02 until G01 COMPLETE.'
ledger['candidateVersion'] = manifest['releaseVersion']
ledger['candidateSourceCommit'] = manifest['prototypeCommit']
ledger['tests']['g01ArtifactInteractions'] = 'PASS14 cross-module cases; six scores500/800/750/833/667/667; six edited playable previews; actual Linux frontend artifact'
ledger['tests']['g01Accessibility'] = 'PASS axe WCAG A/AA11 reviewed screens, zero reported violations after focused contrast repair; keyboard,320–1920 and200% text scale'
ledger['tests']['g01Security'] = 'PASS independent source review, strict local-voice guards, unchanged immutable-identity/MFA boundary; no live domain/provider mutations'
ledger['tests']['g01Production'] = 'PASS exact digest revisions Healthy/latestReady/100%; readiness200; guest API401/page contains no gallery; no-store/noindex; old home/church/reader200; auth flags unchanged'
ledger['tests']['notRun'] = ['hosted CI','full application integration/e2e suites (targeted unchanged baseline reused)','manual screen-reader/physical iOS/touch-device review','owner G01.1 design approval and authenticated gallery review (G00 report access previously verified)']
ledger_path.write_text(json.dumps(ledger,indent=2),encoding='utf-8')
print(f'G01 technically deployed; {len(checks)} artifact cases and11 accessibility screens verified. Progress {ledger["verifiedImplementationPercent"]}% verified/{ledger["deployedCompletionPercent"]}% deployed; owner approval pending.')
