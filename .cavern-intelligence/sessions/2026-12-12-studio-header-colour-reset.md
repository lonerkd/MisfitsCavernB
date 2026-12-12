# 2026-12-12 — The Studio's header and colour reset (3.75, first build)

Owner Dec 12: "do a few agents at the whole studio and really finding its
form and stricture", then "Ok on ur plan" on the written direction (seven
sections, a rail, one accent, five type sizes; backlog 3.75). This PR is its
first build: the header and the colour.

## Shipped
- **One header style.** `ToolHeader` is flat type over a hairline: no card,
  no radial glow, stats as inline mono text instead of pills, title 20 px
  bold, purpose 13 px, a "Next" line marked by a left rule instead of a
  tinted box. Same component, so every tool changes at once.
- **No two headers of the same weight.** `UnderTabHeaderContext`: inside a
  tab that opened with its own header (Story, Post), a tool's header renders
  as the second level (h3, 16 px, no icon or eyebrow, no rule). The header
  still leads its page (the Nov 27 rule in `header-order.test.ts` holds).
  Story › Scenes is titled "Scenes", like its tab.
- **One accent.** Inside the Studio's `.page` scope, `--accent`,
  `--accent-dim`, `--accent-glow`, `--border-accent` and `--on-accent` come
  from the theme's `--studio-color`, pulled 30% toward `--fg` so it reads as
  text on light and dark themes; `--studio-dim` / `--studio-line` are mixed
  from it instead of hard-coded indigo; the tab bar's selected tab and the
  module label use them. The per-project accent no longer colours Studio
  headers (the `accent` prop is gone from `ToolHeader`, `TabHeader` and
  `ToolIntro`); printed documents keep the project colour.
- **The first-open tool note** (`ToolIntro`) is a slim line with a left
  rule, in the accent, not a boxed red tint.
- Two 10 px labels on the finishing path are 11 px. The design census
  shrank (literal CSS colours 155 → 150, accent literals 39 → 38).

## Verified
`npm run typecheck`, `npm run lint` (0 errors; 6 warnings, none new),
`npm run test`, `npm run build`, `npm run sync-intel`, the design census.
**Not verified:** a look in a browser. A cloud container cannot run the
local Supabase stack and the Vercel preview asks for a sign-in, so the new
header and accent have not been seen on a real screen in any theme; the
accent's contrast was worked out by hand for the default theme (about 5:1
on its background), not measured by `theme:scan`.

## Next
3.75's builds in order; the seven sections and the rail wait for Library
Find (it edits `LibraryTab`).
