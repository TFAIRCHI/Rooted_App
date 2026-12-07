# wordsearch scoring contract

Specified production policy retained verbatim below; production server validation is NOT IMPLEMENTED by G01.

default 10×10 grid, 6–10 unique words, permitted direction set, grid seed and actual generated immutable matrix, canonical allowed occurrences, references. Validate each word fits, exists at its stored coordinates and does not introduce unacceptable accidental strings; detect unintended duplicate target occurrences and regenerate or treat all verified occurrences as valid. Generator must have finite retry bound and explicit failure. Only unique found target IDs count. Hint reveals location and marks that word unscored. `score = round(1000 × unique unhinted found / total words)`; completing all including hinted words ends game; allow early finish with earned partial credit. No time bonus.

G01 exact-image browser result verified: 667/1000; capture wordsearch-result-667.png, evidence/interaction-artifact-capture-repair.json. Shared game-contract.ts uses clamped half-up integer normalization. All values remain demonstration results; no live score or rank event. Own HANDOFF contains additional deterministic boundaries. G10 server/abuse/immutable-attempt release remains NOT_STARTED.
