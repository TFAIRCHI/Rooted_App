# G02 Study stages contrast handoff

Contract: `FINAL-BASELINE-REPAIR-TASK.md`, final two-case baseline repair. No commit created; changes remain in the shared worktree.

Changed `frontend/app/studio-stages.css` only for production: added an enabled, inactive stage-button foreground override to `#465d64`. The selector excludes disabled buttons and `[aria-current=step]`, preserving their existing cascade. No geometry, typography, route, component, or test changes.

Validation: one Node calculation using WCAG sRGB relative luminance and `(lighter + 0.05) / (darker + 0.05)`. Ratios for `#465d64` against existing pale CSS surfaces:

| Background | Contrast |
| --- | --- |
| `#f1f7f3` | 6.424:1 |
| `#f6f4ee` | 6.343:1 |
| `#fffefb` | 6.917:1 |
| `#fffefa` | 6.913:1 |
| `#eff4ef` | 6.264:1 |
| `#e7f1e8` | 6.028:1 |

All calculated ratios exceed 4.5:1. Inspected the scoped CSS diff and source active/disabled selectors; `git diff --check -- frontend/app/studio-stages.css` passed. Git emitted its existing LF-to-CRLF conversion warning. ESLint was not used as a CSS validation claim.

Browser/axe: not run by this owner. Parent owns the actual date-first core and phone/full-reader parity two-case batch after rebuilding the frontend image once. Source calculations do not establish rendered browser contrast or the overall case result.
