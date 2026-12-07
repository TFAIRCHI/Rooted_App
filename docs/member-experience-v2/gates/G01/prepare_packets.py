from pathlib import Path
root = Path(__file__).resolve().parents[2]
games = [('01-verse','VERSE','VerseSimulation','verse'),('02-knowledge','KNOWLEDGE','KnowledgeSimulation','knowledge'),('03-match','MATCH','MatchSimulation','match'),('04-timeline','TIMELINE','TimelineSimulation','timeline'),('05-wordsearch','WORDSEARCH','WordSearchSimulation','wordsearch'),('06-memory','MEMORY','MemorySimulation','memory')]
for directory, role, export, filename in games:
    packet = root / 'games' / directory / 'TASK-G01-r1.md'
    if packet.exists():
        continue
    packet.write_text(f'''# Immutable G01 {role} simulation task r1
Purpose: high-fidelity independently playable prototype and manual content-editor simulation; no production feature.
Requirements: G01.A02/A05, own SPEC acceptance; no owner design approved yet.
Dependency: G00 COMPLETE; shared design-simulation-v1 contract, game-contract.ts v1.
Allowed: own SPEC.md, own role agents/{role}.md, contracts/design-simulation-v1.md, frontend/AGENTS.md and applicable installed Next guide; relevant own existing code only.
Own targets: frontend/components/design-preview/{filename}.tsx and {filename}.module.css; own game HANDOFF.md. Export {export} with SimulationProps.
Design: contract draft palette/type; own distinctive visual mechanics. Directional references never approved. Clearly DEMO, sources/provenance, no invented church assets. Correct game-specific scoring/hints/accessibility/editor per own SPEC.
Acceptance: instructions/start, real play, invalid/wrong/hint where relevant, deterministic score/results/replay; keyboard/touch,320px, reduced motion. editor=true supports game-specific typed manual editing, validation and actual playable preview using edited content. No generic JSON-only editor. Follow game-specific counts and immutable fixture versions in browser simulation. Explain demo-only rank and memory self-report separation.
Excluded: other game specs; shared file edits, schema, auth/API calls, live data/provider access, gallery navigation/styles, migrations, production routes. No duplicated global context or multi-game implementation.
Budget: one targeted own logic/test batch if useful; parent runs consolidated typecheck/lint/build/browser batch. Maximum2 focused repairs per same failure, then HANDOFF blocker.
Handoff: changed files, interactions/score fixtures verified, commands/results, limitations, remaining work, contract v1, parent integration (no individual commit needed in shared worktree).
''', encoding='utf-8')
print('Six isolated game task packets ready')
