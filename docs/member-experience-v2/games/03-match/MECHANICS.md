# G01 match mechanics

Design simulation source: frontend/components/design-preview/match.tsx and own CSS module; source b272c0c, contract design-simulation-v1. Protected gallery only.

**Purpose:** association of passages, teachings or themes. **Visual concept:** two-column matching board with illustrated pairs, visually connecting selected items (line/path or linked tiles), completed pairs settle into a matched tray. No generic quiz. Mobile two compact columns or sequential select mode with visible state; no drag-only requirement.

**Prototype fixture:** Match Psalm 23:1 → The Lord as shepherd; Psalm 119:105 → God's Word as guidance; Matthew 5:14 → Light of the world; John 6:68 → Words of eternal life. Tap/select left then right, submit pair, display feedback and reference. Wrong pair remains unmatched and consumes an attempt for that left item; selecting/deselecting before submission does not.

Actual member simulation is independently playable. Own HANDOFF and G01/EVIDENCE record checked behavior and limits. This is not production G08 acceptance.
