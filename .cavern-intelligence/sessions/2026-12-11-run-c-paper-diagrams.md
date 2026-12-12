# 2026-12-11 — Run C part 4: shot diagrams show on Paper

Owner, 2026-12-11 22:17, phone shot-type picker (EWS…2S): "They don't show
on paper" — the figure silhouettes were near-invisible in the Paper theme;
only the OTS foreground read.

## Root cause

`FramingDiagram` painted its frame a literal near-black (`#0b0e18`) while
the figure is drawn in `rgba(var(--fg-rgb), …)` tints. On dark themes
`--fg` is pale, so it read; on Paper (and Editorial/Lagoon) `--fg` is dark
ink — dark figure on a near-black frame. The OTS foreground read because
it alone used `var(--surface)`, near-white on Paper. Same literal sat
behind the storyboard card (`.frame` in `shots.module.css`), the figure's
eyes, and the POV vignette; the Insert card used a literal gold
(`rgba(245,197,66,…)`) and the FrameMarks arrows a literal `#ffd54a`,
both weak on a light frame.

## Fix — frame and figure are a token pair

- Frame rect, eyes, POV vignette, storyboard `.frame`: `var(--bg-3)`.
  The figure's `--fg` tints are tuned against the theme surfaces, so the
  silhouette now reads in both modes; dark themes barely move
  (`--bg-3` is the same ink-blue family the literal came from).
- OTS foreground: `color-mix(in srgb, var(--fg) 22%, var(--bg-3))` with a
  stronger outline — a foreground mass that separates from the frame in
  every theme, including Custom (where `--bg-3`/`--surface` collapse).
- Insert: `rgba(var(--warn-rgb), …)` — gold on dark, deepened amber on
  light, per the status-token rule. FrameMarks arrows: `var(--warn)`,
  hover `var(--danger)`; the shot-status chip border: `--ok-rgb`.
- Ground line 0.2 → 0.35 alpha. Labels and the selected card were already
  tokenised (`--fg`/`--fg-muted`, accent border + wash) and read on Paper.
- Pin: `FramingDiagram.test.tsx` — every shot size paints only with
  `var(--…)` colours (no hex/numeric rgba in fill/stroke/stop-color), the
  frame is `--bg-3`, the CSS frame/arrows are tokens with no hex left in
  `shots.module.css`, and the flattened figure/insert contrast on
  `--bg-3` is ≥3:1 (outline/warn) in Paper, Editorial, Lagoon, Misfit and
  Cavern, measured from `globals.css` like `lib/themes/themes.test.ts`.

## Sibling census (diagram/icon surfaces, same pattern)

- **Storyboard frames**: fixed above (`.frame` + arrows). A real frame
  image covers the token background; number/status chips already ride
  `--glass` + `--fg`.
- **Camera/lens, blocking**: no diagram components exist — camera is the
  FramingDiagram picker; there is no blocking/floor-plan surface.
- **Other SVG diagrams**: `CharacterInsights` (relationship graph),
  `WorldEditor` (map), `DiscSwitch`, `PhasePanel` ring — already token
  fills/strokes (`--fg`, `--accent`, `--ink-rgb` tints); no literal fills
  remain in `components/studio`, `components/world` or
  `components/progress`.
- **Self-contained artwork, left alone**: `film/Sky` (white on its own
  sunset gradient in every theme — the gradient is the surface, and its
  no-light state already falls back to theme tokens), brand
  `Mark`/`PixelLoader` (white/black are mask channels, not colours), the
  Cavern visualizer (a deliberately dark full-screen scene), video/still
  tiles (`--media-bg`, dark in every theme by design).
- **Canvas**: `cavernScene.ts` / `Mark3D` draw the same dark scene art;
  no theme-surface canvas diagram exists. Budget-sheet fills are print
  spreadsheet colours, not UI.
- **Icons**: lucide throughout (220 files), `currentColor` by default —
  they inherit the themed text colour; no literal-fill icon set found.
  The Discord glyph on auth is a brand colour, correct as-is.
- Left as census, not fixed: status-dot literals in breakdown/readiness/
  stripboard CSS (`#34c77b`, `#fbbf24`…) — saturated mid-tones that read
  on both modes; tokenising them is Wave-2 census burn-down, not an
  invisibility fix.

## Verification

Local, fresh worktree at `a6d5d19a`: `npm ci` ok; typecheck ok; lint
0 errors (6 pre-existing warnings; one earlier full-lint run was
OOM-killed under sibling-worktree load, rerun clean); targeted tests
25/25 (new `FramingDiagram.test.tsx` 18, FrameMarks, framing); full suite
652 files passed, 2 corpus files' 7 tests timed out at 5 s under VM load
and passed 18/18 rerun alone (5136 tests passed in the full run); build
ok; `design:census` refreshed (literal colours TSX 270→262, CSS 159→155);
`sync-intel` and `bible` run, no drift beyond this change. Source change
is ~15 lines in app/components, so no e2e touch. Not verified: a real phone in
Paper — owner feel-check: open a shot's Camera dialog on Paper and on a
dark theme; every size card should show its figure, OTS should read
foreground-past-subject, POV should vignette to the frame colour, and the
storyboard card behind a diagram should match the picker.
