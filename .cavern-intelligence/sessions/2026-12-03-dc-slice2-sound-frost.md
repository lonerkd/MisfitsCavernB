# Session - 2026-12-03: design consistency slice 2 — Sound frosts

Design-consistency audit slice 2 (S-D1 / F-D6 / S-D7 in
`DESIGN-CONSISTENCY-AUDIT-DEC03.md`). Frost reaches a surface only through its
inline style: `globals.css` gives a backdrop blur to elements whose style
attribute carries `background: var(--surface)` (or `--surface-2` / `--glass`)
and redefines those tokens translucent under `[data-frosted]`. Sound's Deck,
Library rows, search cards and SceneTimeline detail painted with the Tailwind
class `bg-[var(--sunken)]` — invisible to those selectors, and `--sunken` is
never redefined — so Sound stayed flat while the rest of the suite frosted.
The island player's panel also hard-coded `blur(30px)`, ignoring the frost
off-switches entirely.

What changed (paint only — no layout, no geometry):

- **`components/audio/SoundDeck.tsx`** — both states of the deck (the slim
  empty strip and the artwork-led shell) repaint from `bg-[var(--sunken)]` to
  inline `background: var(--surface)`. The two-state, artwork-led layout
  (sanctioned variant S-E2) is untouched.
- **`components/audio/SoundLibrary.tsx`** — item rows and the loading skeleton
  repaint the same way (one row fix covers songs and SFX, F-D6).
- **`components/audio/SceneTimeline.tsx`** — the scene detail card (desktop)
  and the loading skeleton repaint the same way; the phone branch still paints
  nothing, as before.
- **`app/(suite)/soundtrack/page.tsx`** — the two dynamic-import loading
  skeletons and the Spotify search-result cards repaint the same way; the
  cards keep their hover wash, now applied to the inline background on
  mouse enter/leave since the Tailwind hover class painted over the class
  this slice removes. The Spotify embed itself (S-E3) is untouched — only the
  card framing around the search results changed.
- **`components/shell/GlobalAudioWidget.tsx`** — the island player's panel
  blur moves from hard-coded `blur(30px)` to `var(--frost, none)` (plus the
  `-webkit-` twin), so it follows the same frost switches as every other
  surface instead of blurring unconditionally.
- **`components/audio/sound-frost.test.ts`** (new) — source pins: no Sound
  surface contains `bg-[var(--sunken)]`; the Deck paints both states, the
  Library its row + skeleton, the SceneTimeline its detail + skeleton, and
  the page its search cards + two skeletons with inline `--surface`; the
  island player carries no hard-coded blur and reads `var(--frost, none)` on
  both backdrop-filter properties.

The exempt player stayed exempt: the Cavern full-screen player (S-E1) lives
in `components/shell/CavernVisualizer.tsx` + `components/shell/visualizer.module.css`
("The cavern is always dark, whatever the theme: it is a room, not a page") —
neither file is in this diff, `git status` shows them unmodified, and their
existing test (`CavernVisualizer.test.tsx`) runs in the suite below. The
island widget changed here is the S-D7 panel, a different surface from the
Room.

Verification: full local verify on the final tree (typecheck, lint, full test
suite, production build) — see the PR's Verified line for the numbers;
`eslint-suppressions.json` unchanged; no migration. Not verified by eye in a
browser: the change is a paint-mechanism swap pinned by the source tests
above, and frost on/off is a token flip the existing `[data-frosted]`
selectors already prove on every other surface.
