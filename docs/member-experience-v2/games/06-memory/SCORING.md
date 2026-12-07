# memory scoring contract

Specified production policy retained verbatim below; production server validation is NOT IMPLEMENTED by G01.

3–5 distinct passages or approved short excerpt prompts, translation and canonical text with explicit accepted variants; exact normalized word sequence per card required for 1 unit. Normalize Unicode, case, punctuation and whitespace; do not normalize away meaningful missing/changed words. Specify translation variants in content, never use an LLM judgment. One committed answer per card. `score = round(1000 × correct recalled cards / total cards)`. 2/3 = 667. Support assistive input/paste as part of accessibility and accept the limits of casual competition; do not claim closed-book enforcement. Practice cards can include the ranked passage but not reveal the official prompt beforehand in ranked mode.

G01 exact-image browser result verified: 667/1000; capture memory-result-667.png, evidence/interaction-artifact-capture-repair.json. Shared game-contract.ts uses clamped half-up integer normalization. All values remain demonstration results; no live score or rank event. Own HANDOFF contains additional deterministic boundaries. G11 server/abuse/immutable-attempt release remains NOT_STARTED.
