# G01 wordsearch mechanics

Design simulation source: frontend/components/design-preview/wordsearch.tsx and own CSS module; source b272c0c, contract design-simulation-v1. Protected gallery only.

**Purpose:** pattern recognition and recall of biblical vocabulary. **Visual concept:** letter-grid puzzle board with subtle ruled paper and high-contrast word highlight trails; word bank and reference panel; desktop uses wide puzzle/work area, mobile preserves usable cells. No image of a grid substituted for interactive grid.

**Prototype fixture:** selected sermon words FAITH, GRACE, WORD, LIGHT, LOVE, TRUTH with approved related passages. Deterministic seeded grid. Click/tap start then end (keyboard accessible) or drag over a straight line; found words remain highlighted, with source meaning. Allow horizontal/vertical/diagonal directions and reverse only as configured; show rules before start.

Actual member simulation is independently playable. Own HANDOFF and G01/EVIDENCE record checked behavior and limits. This is not production G10 acceptance.
