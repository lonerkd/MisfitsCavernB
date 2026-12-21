# Design batch 1, slice 1: Sky and Paper on tokens, contrast, motion

Owner (2026-12-20): bring every tool to the design standard, production tools first.

- Sky: halo behind horizon times and the limit bar (white on the warm horizon glow was 1.7:1), geometry memoised, one-time entrance gated by `prefers-reduced-motion`.
- New tokens: `--paper-hair`, `--sky-ink`, `--sky-ink-dim`, `--sky-stamp`, `--sky-halo`.
- Literal colours in call sheet, stripboard, on-set, readiness, breakdown and film CSS modules moved to tokens (status colours follow the theme, so they deepen on light themes).
- Census refreshed (shrink only).

Not done, next slice: ~900 raw buttons/inputs/selects in `components/studio/production` (MoneyView, BudgetLines, PaperworkView, LocationsView, OnSetView first) onto `components/ui` primitives, and off-scale spacing in their CSS.
Verified: typecheck, eslint on touched dirs, vitest (film, lib, themes, scripts: 457 passed); the sky was rendered in a browser (times and the limit bar read). Not verified: the full app (no Supabase stack here), the light themes, the build.

## Slice 2: 155 Studio buttons onto `components/ui/Button`
AST codemod over `components/studio/production`: every `<button className={s.btn|btnPrimary|btnGhost|btnDanger [+ small]}>` became `<Button variant=quiet|primary|ghost|danger size="sm">` (32px, on the control scale; was 28/34px 11px mono). Conditional, composed and module-specific buttons were left alone. Raw buttons outside `components/ui`: 935 to 783; primitive-adoption baseline and census rewritten (shrink only).
Visible change to look at: Studio primary buttons now use the suite accent/primary instead of `--studio` indigo, and sentence-case Hanken instead of 11px mono.
Verified: tsc, eslint (0 errors), vitest (6205 passed; 1 failure, `switch-consistency` Windows path separators, fails on the base too), `next build`. Not verified: the app in a browser, Playwright specs.
Left: 95 inputs, 21 selects, 19 textareas (`s.input` wrappers add a div, so each needs a layout check), ~50 module-specific buttons.

## Slice 3: 175 inputs, selects and textareas onto `components/ui`
Same AST approach: `<input|select|textarea className={s.input|select|textarea}>` became `Input`/`Select` (`size="sm"`, 32px) and `Textarea`. Fields with spreads, extra classes, or their own size/label props were left alone. Raw inputs 324 to 201, selects 102 to 72, textareas 67 to 45; raw controls outside `components/ui` now 1101 (from 1,461 at the start of the batch).
Look at: the shared field wraps the control in a div (inside the old `<label>`), `Textarea` auto-resizes and starts 96px tall (was 64px), and focus rings follow the suite accent, not `--studio`.
Verified: tsc, eslint (0 errors), vitest components+lib (5989 passed, same single Windows-path failure as the base), build. Not verified: layouts in a browser, Playwright specs.

## Slice 4: spacing snapped, icon buttons, what stays raw
Off-scale padding/margin/gap in the production and film CSS modules and inline styles snapped to the nearest step of the 2px scale (59 values; census 823 to 764). Six `s.iconBtn` buttons became `Button variant="icon"`. 
The ~45 raw controls left in `components/studio/production` are deliberate: row and disclosure toggles, the stepper and day-move buttons, the call sheet's paper-styled buttons, colour and file pickers (hidden or native by design). They stay in the adoption baseline as the short list of exceptions.
