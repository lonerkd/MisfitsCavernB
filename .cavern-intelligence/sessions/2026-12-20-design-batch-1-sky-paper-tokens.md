# Design batch 1, slice 1: Sky and Paper on tokens, contrast, motion

Owner (2026-12-20): bring every tool to the design standard, production tools first.

- Sky: halo behind horizon times and the limit bar (white on the warm horizon glow was 1.7:1), geometry memoised, one-time entrance gated by `prefers-reduced-motion`.
- New tokens: `--paper-hair`, `--sky-ink`, `--sky-ink-dim`, `--sky-stamp`, `--sky-halo`.
- Literal colours in call sheet, stripboard, on-set, readiness, breakdown and film CSS modules moved to tokens (status colours follow the theme, so they deepen on light themes).
- Census refreshed (shrink only).

Not done, next slice: ~900 raw buttons/inputs/selects in `components/studio/production` (MoneyView, BudgetLines, PaperworkView, LocationsView, OnSetView first) onto `components/ui` primitives, and off-scale spacing in their CSS.
Verified: typecheck, eslint on touched dirs, vitest (film, lib, themes, scripts: 457 passed); the sky was rendered in a browser (times and the limit bar read). Not verified: the full app (no Supabase stack here), the light themes, the build.
