# 2026-12-11 — Run C part 1: long-list navigation, Breakdown/readiness first (3.69)

Owner doctrine (Dec 11): the island switches, workflows control; readiness
rows are the decent exemplar, don't over-redesign; scale is the problem —
184 scenes scroll for ages. Grouping/jump/density/sticky/keyboard/
virtualization, natural movement, not button-locked paging.

## What shipped

- **Primitive**: `lib/ui/long-list.ts` (pure: grouping with the empty bucket
  last, jump matching — exact scene label, then heading prefix, then
  heading fragment; a bare number never substring-matches a heading —
  clamped keyboard stepping, device-local choice storage) +
  `components/ui/LongListNav.tsx` (one slim frosted sticky bar: jump box,
  the surface's groups in the FilterBar language, density on the stepped
  disc; `/` focuses jump — the Boards precedent, the island's search is
  Caps+~ so `/` is free; `longListKeyDown` gives j/k/arrows/PageUp-Down/
  Home/End between `data-longlist-row` rows, Enter stays the row's own
  press; `useLongListChoice` persists density/grouping in localStorage,
  device-level only).
- **Readiness**: grouping Day / Location / Script order (no act field exists
  on a scene — not invented), jump-to-scene clears the filter, expands,
  attends, scrolls and focuses the row (a miss says "No scene matches" in
  the bar), comfortable/compact density (compact folds the why-line away),
  sticky frosted group headers with counts under the bar, keyboard
  traversal between rows.
- **Breakdown scene sheets**: same bar (Group sheets: Script order / Day /
  Location, density shared with Readiness), jump switches to the sheets,
  attends, scrolls and focuses the sheet (Enter on a focused sheet
  attends), sticky group headers, keyboard traversal between sheets.
- **Perf**: no windowing. Every row/sheet stays in the DOM and
  `content-visibility: auto` + `contain-intrinsic-size` skips off-screen
  layout/paint (expanded readiness rows opt out). At a few hundred rows the
  DOM is not the bottleneck; windowing would break scrollIntoView/follow,
  find-in-page and focus order, or have to fake them.

## Not done / feel-checks owed

- Sticky offsets (bar one line desktop, two on phone; headers clear it) are
  measured from the bar's CSS, not looked at in a browser — the owner
  feel-check on a long project (184 scenes, phone + desktop) is the gate,
  including whether the sticky bar earns its height on a phone.
- Category-mode Breakdown elements and every other long-list tool (cast,
  locations, schedule…) do not have the bar yet — the primitive is ready
  for them; adoption is its own slice.
- Act grouping waits on an act field existing in the data.
- e2e readiness spec extended (jump/group/density/keyboard) but not run
  locally: no local Supabase stack in this worktree.
