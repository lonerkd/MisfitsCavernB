# Design upgrade Wave 1a — foundation (tokens, lint, census, docs, type sweep)

Owner direction Dec 10, 2026: suite-wide design degradation, foundation
first. This is Wave 1 (a–d) of the wave plan: the system underneath the
surfaces, so later waves stick.

## What changed

- **Tokens completed** (`app/globals.css`): `--accent-rgb` and status
  `-rgb` triples per theme (custom themes publish them too), four elevation
  tokens + `--shadow-glow`, motion durations 120/200/300/500 beside the
  easings, icon sizes 12/14/16/20/28 + one stroke, the admitted 2px spacing
  grid (`--s-1`…`--s-12` = 2·4·6·8·10·12·16·20·24·32·40·48), the four-step
  border/tint alpha scale (`--hairline`/`--line`/`--line-strong`/`--fill`),
  display steps `--display-4`…`--display-1`. Dead tokens deleted after
  verifying zero uses (`--ar-*`, `--scrim`, `--gutter`, `--cream`,
  `--wordmark`, `--secondary-dim`, `--script-color`, `--portfolio-color`,
  `--ease-out`, `--r-xl`, `--text-xl/2xl`, `--radius-md`) and dead global
  classes with them (`.btn-primary`, `.btn-ghost`, `.cta-btn`, `.card`,
  `.module-tile`, `.input-field`, `.glass*`, `.film-chrome`, `.badge`).
  Undefined-but-used tokens defined: `--accent-hover`, `--err`,
  `--surface-solid` (`--btn-accent` is set from JS and stays).
- **Mechanical burn-down**: 105 hand-mixed accent literals →
  `rgba(var(--accent-rgb), α)`; black veils/shadows → `--scrim-flat` /
  `--scrim-flat-strong` / `rgba(var(--scrim-rgb), α)`; status hand-mixes →
  status `-rgb`; exact-alpha border/background tints → the alpha scale
  (173 sites). Identical paint on the default theme; tints now follow the
  chosen theme instead of staying ember.
- **The 11px floor is law, and already was**: `--mc-min-font` is 11px
  unconditionally, so the 382 `max(9px, var(--mc-min-font))` fine-print
  strings already rendered 11px everywhere. They are now written as 11 —
  a pure substitution, no visual change, no fine-print exception, and lint
  rejects the string form from here.
- **Lint holes closed**: the colour rule covers `border*`, `boxShadow`,
  `outline` and template literals, anywhere in the value; string-form
  `fontSize` is checked against the floor. No baseline growth: every newly
  flagged site was fixed, not recorded.
- **Census ratchet**: `scripts/design-census.mjs` counts literal colours
  (TSX/CSS/lib), off-scale spacing, raw controls outside `components/ui`,
  shadow recipes, icon sizes, tint alphas, sub-11 type, rem sizes, dead
  tokens and suppressions into `.cavern-intelligence/design-census.json`;
  its test fails on growth and on a stale shrink, like island-coverage.
  CSS-module literal colours are census-counted (stylelint would be a new
  dependency for one check).
- **Docs describe the real system**: `design-tokens.md` rewritten (dead
  component table deleted, density rule stated — base 13–14px, 11px labels
  only, control heights 32/40/44, gap scale, weights), `design-language.md`
  reconciled. Waves 2–7 filed as backlog 3.65.
- **Display/weight sweep**: rem titles ≥1.5rem → display tokens (56 sites),
  titles to weight 800 where they are clearly titles (54 sites). Smaller
  rem sizes and non-display 600/700 titles are filed in 3.65, not forced.

## Census, before → after

Literal colours TSX 536 → 278, CSS 197 → 161; accent literals 149 → 44
(the rest are data colours: project-accent fallbacks, palettes);
scrim literals 82 → 21; sub-11 type 382 → 0; rem sizes 21 → 13 distinct;
dead tokens 24 → 0; design suppressions 94 → 41 (total 843 → 788, pruned). Unchanged by design (counted for later waves):
off-scale spacing 889, raw button/input/select 1063/377/134 (1060 before the IA restructure landed on main; its three net-new raw buttons are recorded, not hidden), shadow
recipes 55, icon sizes 28 distinct / 489 off-scale, tint alphas 39.

## Verified / left

See the PR's Verified line. Left, filed in backlog 3.65: Waves 2–7 and the
Wave 1 leftovers named there.
