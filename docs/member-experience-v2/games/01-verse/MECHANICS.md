# G01 verse mechanics

Design simulation source: frontend/components/design-preview/verse.tsx and own CSS module; source b272c0c, contract design-simulation-v1. Protected gallery only.

**Purpose:** Scripture recall. **Visual concept:** editorial Scripture reading surface, verse typesetting, inline missing words, word-bank chips, restrained parchment/ink accents. Not a multiple-choice question list. Desktop: large verse canvas beside reference/help panel; mobile: verse above wrapped bank. Blank focus is obvious; text remains legible at zoom.

**Prototype fixture:** Psalm 119:105 (KJV): “Thy word is a lamp unto my feet, and a light unto my path.” Blank `lamp` and `light`; bank lamp / light / shield / rock. Selecting a chip inserts into focused blank; permit keyboard selection, undo before submit, and optional hint/reveal. Wrong guesses provide gentle feedback and correct answer with reference after submission. Show next passage only after feedback. Use passage text as canonical, preserve punctuation, and match case-insensitively for optional typing; do not reject correct text merely for case. Ranked blank tokens are unique or explicitly associated with slot IDs; repeated words must remain usable. Server tracks first submitted answer per slot and hints. Practice permits retries without rank credit.

Actual member simulation is independently playable. Own HANDOFF and G01/EVIDENCE record checked behavior and limits. This is not production G06 acceptance.
