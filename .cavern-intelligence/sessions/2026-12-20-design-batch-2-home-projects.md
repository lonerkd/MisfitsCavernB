# Design batch 2: Home, Today, Projects, Hub, phase panel

Owner (2026-12-20): bring every tool to the design standard; batch 2 is Home, Today, Projects and Hub.

- The phase panel (`components/progress`) takes its accent and ink from `--accent` and `--on-accent` (was a literal orange and white); `tokens-only.test.ts` pins it.
- Six free-text fields (help case form, support thread, incident reply, announcement box, the view-as tier select) and the phase gate's buttons moved onto `Input`/`Textarea`/`Select`/`Button`.
- 85 off-scale spacing values in these surfaces snapped to the 2px scale (census 764 to 738 on top of batch 1); one inline `#ff6b6b` became `var(--danger)`.
- Left raw on purpose: the phase pills (`progress.module.css` `.primary`/`.ghost`, phase-accent and pill-shaped), the Production Manager's dense inline-styled mini controls (borderless inline editors a bordered field would break), and row/toggle buttons.
Verified: tsc, eslint (0 errors), vitest, build. Not verified: the screens in a browser or the Playwright specs (no local stack).
