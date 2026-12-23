# Session - 2026-12-03: design-consistency slice 1 — the hex-alpha suffix bug

First slice of the Dec 3 design-consistency audit (P-D1, P-D2, N-D3). Tints
built by appending a hex alpha to a colour string (`` `${color}30` ``,
`color + '30'`) are only valid CSS for literal hex colours. Fed a theme token
(`var(--accent)`) or a `readable()` string (`light-dark(…)`) they build
invalid CSS the browser drops without a word — so five of the six DeptWindows
lost their hover border, corner glow and Open-pill fill, the production
manager's Add/Save buttons rendered untinted, the hub's hero glow (a beloved
treatment — implementation fixed, design untouched) rendered nothing, and two
of the three toast types lost their border.

What changed:

- **`lib/util/color.ts`** — new `tint(color, pct)` helper:
  `color-mix(in srgb, <colour> N%, transparent)`, which accepts any colour.
  Percentages are the old hex alphas converted (30→19, 40→25, 1a→10, …), so
  the designed strengths are unchanged. Unit tests in `lib/util/color.test.ts`
  pin the output for hex, token and `readable()` inputs.
- **`components/projects/hub/DeptWindow.tsx`** — every suffix tint (hover
  border, corner glow, header divider, Open pill, asset-preview cells) now
  goes through `tint()` on the raw department colour. Chrome, fade and the
  phase palette untouched, per the audit's must-not-touch lines.
- **`components/projects/hub/ProductionManager.tsx`** — the manager's
  `accent` prop is `readable()` output, so its button tints now mix from a
  new `rawAccent` prop (the project's raw accent, plumbed from the hub page,
  falling back to `var(--accent)`); `AddForm`/`AddCrewForm` receive it too.
  Button text still uses the readable accent.
- **`app/(suite)/projects/[id]/page.tsx`** — the hero glow mixes from
  `project.accent` (raw) instead of suffixing the `readable()` string, and
  passes `rawAccent` down. The glow's gradient shape and strength are as
  designed.
- **`components/ui/Toast.tsx`** — the type border goes through `tint()`.
  Placement and recipe untouched (that's slice 5).
- **Guard test** — `components/projects/hub/tint-suffix.test.ts`
  (source-scan, the house idiom) bans both suffix forms in the four touched
  files and requires `tint(` in each, so the bug can't creep back there.

Scope boundary, deliberate: suffix tints elsewhere in the suite are fed by
literal hex colours (valid CSS today — the phase palette is a sanctioned
variant, P-E3, and the pitch surface's accent handling belongs to its own
audit per the design-consistency audit), so they are not this slice. If a
token ever feeds one of those call sites it breaks the same silent way; the
`tint()` helper is the fix to reach for then.

Verification: full local suite, typecheck, lint and production build on the
final tree (numbers in the PR); `eslint-suppressions.json` unchanged; no
migration. Not verified by eye in a browser from this worktree — the parent
session live-verifies the hub after merge (hover a DeptWindow, the hero glow,
an error toast border).
