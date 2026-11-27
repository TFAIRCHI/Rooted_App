"""Freeze review source/evidence without inventing owner approval."""
import datetime
import hashlib
import json
from pathlib import Path

repo = Path(__file__).resolve().parents[4]
root = repo / 'docs/member-experience-v2'
path = root / 'design/approval-manifest.json'
manifest = json.loads(path.read_text(encoding='utf-8'))
manifest.update(version='G01.1', status='AWAITING_OWNER_APPROVAL', approved=False,
                prototypeCommit='b272c0ca4b357ce4db4753b668e7a26544e83600',
                releaseVersion='v2-g01-gallery-20261127-1',
                reviewUrl='https://rooted-together.com/admin/design-preview',
                frozenAtUtc=datetime.datetime.now(datetime.timezone.utc).isoformat(),
                preparationOnly=False,
                ownerAction=None)
source = sorted((repo / 'frontend/components/design-preview').glob('*'))
manifest['sourceFiles'] = [{'path': str(p.relative_to(repo)).replace('\\','/'), 'sha256': hashlib.sha256(p.read_bytes()).hexdigest()} for p in source if p.is_file()]
captures = sorted((root / 'gates/G01/evidence').glob('*.png'))
manifest['captures'] = [{'path': str(p.relative_to(root)).replace('\\','/'), 'sha256': hashlib.sha256(p.read_bytes()).hexdigest(), 'approvalReference': not p.name.startswith('FAILED-')} for p in captures]
base = {'HOME':'home-1440.png','STUDY':'study-reader-source-local.png','IDENTITY':'profile-consent-ranks.png','RANK':'profile-consent-ranks.png','ADMIN':'church-admin.png','GROWTH':'my-growth.png','COMMUNITY':'community-private-moderation.png','MEMBERAI':'member-ai-grounded.png'}
games = ['VERSE','KNOWLEDGE','MATCH','TIMELINE','WORDSEARCH','MEMORY']
for screen in manifest['screens']:
    domain = screen['id'].split('-')[0]
    screen['status'] = 'PENDING_OWNER_APPROVAL'
    screen['ownerDecision'] = None
    screen['artifact'] = 'frontend/components/design-preview/' + (domain.lower()+'.tsx' if domain in games else 'gallery.tsx')
    screenshot = base.get(domain)
    if domain in games:
        n = games.index(domain)+1
        screenshot = f'game-{n}-intro.png'
        if 'EDITOR' in screen['id']:
            screenshot = f'editor-{n}-{domain.lower()}.png'
    if screen['id'] == 'HOME-TABLET': screenshot = 'home-768.png'
    if screen['id'] == 'HOME-MOBILE': screenshot = 'home-390.png'
    if screen['id'] == 'HOME-ALTERNATE-TENANT': screenshot = 'home-synthetic-1440.png'
    if screenshot and (root / 'gates/G01/evidence' / screenshot).exists():
        screen['screenshots'] = ['gates/G01/evidence/'+screenshot]
    screen['evidenceNote'] = 'Representative base-state capture; inspect exact state using gallery controls and source. Not every state has a separate PNG.'
    screen['interactionPath'] = ('Bible Games > '+domain+'; Church admin > Bible Games Studio for manual editor' if domain in games else 'Top gallery tab for '+domain+'; use viewport, tenant, role and State controls; see REVIEW.md')
manifest['provenance'] = {
    'directionalReferences':'Original owner-supplied files preserved under design/references; not approved production design or church assets.',
    'fonts':'Existing bundled Inter/Lora with OFL files under frontend/public/workspace.',
    'art':'Original code-drawn generic landscape and six tile SVGs, no fabricated church photography/logo.',
    'fixtures':'Synthetic studies, users, standings, metrics, package and community state; supplied KJV examples and cited paraphrases. Production rights/translation and interpretation approvals remain downstream.',
    'speech':'Only explicitly localService device voices; text/timing-only fallback. No live voice provider call.',
}
manifest['approvalScope'] = 'All95 listed screen/state entries, both tenant examples, desktop/tablet/mobile layouts, six distinct playable mechanics/results and six functional editors, plus member/admin/identity/growth/community/member-AI flows.'
manifest['approvalInstruction'] = 'Owner must explicitly approve G01.1 across mandatory scope, or identify rejected domains/screens and requested changes. Login verification or general continuation does not approve unshown designs.'
path.write_text(json.dumps(manifest,indent=2),encoding='utf-8')
frozen = root / 'design/manifests/G01.1.json'
frozen.parent.mkdir(parents=True,exist_ok=True)
frozen.write_bytes(path.read_bytes())
print(f'Frozen {len(manifest["screens"])} unapproved screen/state entries, {len(manifest["captures"])} captures; source {manifest["prototypeCommit"]}.')
