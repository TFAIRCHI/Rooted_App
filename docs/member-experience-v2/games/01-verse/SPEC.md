
**Purpose:** Scripture recall. **Visual concept:** editorial Scripture reading surface, verse typesetting, inline missing words, word-bank chips, restrained parchment/ink accents. Not a multiple-choice question list. Desktop: large verse canvas beside reference/help panel; mobile: verse above wrapped bank. Blank focus is obvious; text remains legible at zoom.

**Prototype fixture:** Psalm 119:105 (KJV): “Thy word is a lamp unto my feet, and a light unto my path.” Blank `lamp` and `light`; bank lamp / light / shield / rock. Selecting a chip inserts into focused blank; permit keyboard selection, undo before submit, and optional hint/reveal. Wrong guesses provide gentle feedback and correct answer with reference after submission. Show next passage only after feedback. Use passage text as canonical, preserve punctuation, and match case-insensitively for optional typing; do not reject correct text merely for case. Ranked blank tokens are unique or explicitly associated with slot IDs; repeated words must remain usable. Server tracks first submitted answer per slot and hints. Practice permits retries without rank credit.

**Ranked content:** 2–4 verses, 4–12 blanks total; each blank has canonical answer, ordered placement, optional accepted spellings for typed mode, distractor list and reference. Each blank worth 1 unit; first submitted correct and unhinted = 1, correct after hint/reveal or after first wrong = 0. `score = round(1000 × earned units / total blanks)`. Hints never reduce below zero; deterministic.

**Editor:** translation and passage picker; render actual text; contributor selects blank spans, bank/distractors and hints, difficulty, references; preview member game; validators for overlapping spans, invalid indices, empty banks, ambiguous alternatives, duplicate options and translation mismatch. AI drafts structured blanks only, not invented verse wording.

**Acceptance:** valid selections, repeated word, undo, wrong-first, hint, completion, resume, keyboard/touch, immutable content, exact score fixtures (2 of 4 = 500), invalid payload rejected, preview no score, published gate visible to pilot only when enabled.

