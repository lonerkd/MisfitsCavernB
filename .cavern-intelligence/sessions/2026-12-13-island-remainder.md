# 2026-12-13 — Island remainder: panels anchor, dots clear the corners

Owner Dec 12–13 (island perfection program): deck order, the music pill
floating mid-screen and the Map sheet remnant, indicator dots clipped in the
curved corners, project/notifications/music panel overlap incl. horizontal
mobile, cutoff. Deck order was already switching-first (apps Q–P, Map,
project, then search/split/undo, then bell/Sound/profile/settings) — now
pinned by `deck-remainder.test.ts` so it cannot drift back.

Roots found and fixed:

- **Remnant/float:** the Sound panel never closed on a route change (bell,
  projects and Map did), so it hid with the deck and resurrected over the
  next page; `held` was only ever set by the leave timer, never cleared, so
  Escape left the deck standing; the Map stayed open over a resting pill
  when its filter held focus. Now: `closeIslandPopovers()` puts every panel
  away (route change, the island's own close), `held` follows the buttons'
  `aria-expanded` via MutationObserver, and the Map counts as engaged.
- **Overlap/clipping:** at 900px and under the deck strip scrolls sideways
  and clipped button-anchored panels on both axes (iPad portrait, narrow
  desk windows, horizontal phones wider than the landscape query). All three
  panels and the Map now take the screen-spanning sheet there; name pills
  hide where the scroller would cut them mid-word.
- **Dot clipping:** the pinned ring sat 8px-fixed from the deck handle's
  edge while the dot scales — clipped by the curved corner at size >1.
  Handle padding and ring inset are scale-true; pips, key badges, Capture,
  its waiting badge and the bell badge now follow `--island-scale` (the size
  dial's traced gaps).
- **Cutoff:** the open deck's inline controls scroll inside the card on
  short screens instead of pushing its top off-screen; the face
  (title/label/lead) shrinks before pushing Capture or activity controls
  off the row; project rows' stagger is capped.
- **Switch truth:** Brief notices off now also stills the typing dot's
  waiting pulse; Caps Lock keys off now also stills the Ctrl/Alt layers.

Verified: see PR. Not verified: a real iPhone landscape pass and the
mid-screen float on device (the remnant paths above are the reproducible
roots; the feel-check is the owner's).
