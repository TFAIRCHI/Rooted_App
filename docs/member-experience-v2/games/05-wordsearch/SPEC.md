
**Purpose:** pattern recognition and recall of biblical vocabulary. **Visual concept:** letter-grid puzzle board with subtle ruled paper and high-contrast word highlight trails; word bank and reference panel; desktop uses wide puzzle/work area, mobile preserves usable cells. No image of a grid substituted for interactive grid.

**Prototype fixture:** selected sermon words FAITH, GRACE, WORD, LIGHT, LOVE, TRUTH with approved related passages. Deterministic seeded grid. Click/tap start then end (keyboard accessible) or drag over a straight line; found words remain highlighted, with source meaning. Allow horizontal/vertical/diagonal directions and reverse only as configured; show rules before start.

**Ranked content:** default 10×10 grid, 6–10 unique words, permitted direction set, grid seed and actual generated immutable matrix, canonical allowed occurrences, references. Validate each word fits, exists at its stored coordinates and does not introduce unacceptable accidental strings; detect unintended duplicate target occurrences and regenerate or treat all verified occurrences as valid. Generator must have finite retry bound and explicit failure. Only unique found target IDs count. Hint reveals location and marks that word unscored. `score = round(1000 × unique unhinted found / total words)`; completing all including hinted words ends game; allow early finish with earned partial credit. No time bonus.

**Editor:** word bank, size, directions, seed/regenerate, source meanings and preview; validate length/characters, duplicate normalized words, grid placement, and accessibility alternatives. Use a single server generator/validator or matching deterministic implementation; never let LLM generate unvalidated letter grids.

**Acceptance:** horizontal/vertical/diagonal/reverse configured, invalid bent path, duplicate discovery ignored, hint, keyboard start/end, grid fits at 320px without hiding controls (accessible alternative if required), 4/6 = 667, seeded reproduction, generation failure, preview isolated.

