# Deck open-state layout — Dec 4, 2026

From the owner's landscape shot of the Lounge #dailies deck, open
(Dec 3, 2026): "Ts look butt, can't have this, capture alone caused
this, fix it in this open state as well as the scroll on the top is
vertical too, also the dots above the apps are cut off."

Three layout defects, three fixes — all in island.module.css, all
scoped to the open deck / compact surface so the resting bar and the
desktop deck are untouched:

1. **Capture wedged mid-deck.** In the open deck the main row wraps,
   and Capture rode that flow onto a centred line of its own. On the
   compact surface the open deck now takes Capture out of the flow and
   docks it at the card's bottom-right corner (its end-of-row place on
   the pill); the main row reserves that corner. Collapsed is
   unchanged.
2. **The top strip scrolled the page vertically.** The app-icon strip
   now pans horizontally (`touch-action: pan-x` alongside the existing
   overflow-x/overscroll rules), on compact and on landscape phones.
3. **Indicator dots clipped.** The dots riding the strip's buttons sat
   hard against the card's top edge; the open deck's strip gets
   headroom (`padding-top` at island scale). The resting bar keeps its
   slim padding — the SLIM rule stands.

Layout only: no action, descriptor or Caps change. Salvaged from the
restart-killed Dec 3 build (worktree misfits-cavern-decklayout) and
re-verified on current main. Pins: deck-open-layout.test.ts (4),
alongside deck-fit / compact-row / island-scroll / caps-engagement —
20 island tests green.

Still open from the same evening's shots (Burst #16): the deck's
panels (notifications, projects, sound player) ghost the page through
themselves — they take the solid panel surface in their own change;
the dock's frost is not touched.
