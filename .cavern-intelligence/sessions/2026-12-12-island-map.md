# Island + Map (Part D lane 2) — Dec 12, 2026

Owner shots: Map wider than the screen (columns guillotined both edges, W
badge cropped over its icon), phone Map with three columns over dead space,
music pill floating mid-screen with a Map remnant stuck above it, panels
overlapping, indicator dots clipped at the card's curved corners, and the
Caps Lock switch not switching the keys off.

Root causes and fixes:

- **Map guillotine:** `.map` centred with `left: 50%` + `transform:
  translateX(-50%)`, but framer-motion owns that element's transform (the
  rise/scale), so the centring was overwritten as it animated; and ten
  columns at `min-width: 104px` never fit the sheet, so they scrolled
  sideways behind a hidden scrollbar. Now centred by margins with a
  viewport-capped width, and the columns are a grid that shares the width
  (10 across, 5 under 960px, 2 on a phone) — every place reachable, none
  cut. Phone recents/loadout are one scrolling row each instead of wrapping
  into dead height; the sheet still clears the island by its measured
  height.
- **Caps switch lied:** off only stopped Caps auto-opening the deck;
  `onDeckKey` never checked the preference, so letters still fired and key
  badges still showed when the deck was open by hover. Both gate on
  `statePrefs.caps` now. Same audit: "Running things" off leaked its
  label/controls/tone/pulse onto the deck and dot, and zone crumbs still
  announced with "Page controls" off — gated. Island size/split/state prefs
  read on first paint instead of flashing from defaults.
- **Typing dot:** keydown-only (paste/IME/dictation/phone keyboards missed
  it), 2.5s flap mid-thought, a 26px pill, SELECT counted as typing. Now
  input + compositionstart count, Delete counts, SELECT does not, the dot
  holds 6s idle and lets go on blur, shrinks to a true 18px/7px dot
  (Capture 40px beside it), and breathes when an activity or notice waits
  behind it.
- **Mid-screen float + remnant:** the entrance transform (`y: 80`) could
  stick; the dock anchor owns position now (opacity-only entrance). The Map
  was not in the island popover system, so it stacked over the bell/Sound/
  projects and stayed floating after the island put itself away. It is a
  popover now (one panel at a time, Escape/outside-press close, focus
  returns to its button) and leaves when the island does, unless focus is
  in its filter.
- **Order:** switching first — apps, Map, project — then verbs (search,
  split, undo), then bell/Sound/profile/settings. Caps hints name W and O,
  and only advertise split when its button is shown. The Map button takes the island row's 46px/19px size
  over the primitive's own 40px/12px, which cropped its icon under the W badge.
- **Dots/badges at the curve:** gentler hover lift, more nav headroom and
  side padding, key badge inset with a surface backing, edge tooltips align
  inward, Capture's waiting count inside the edge, activity titles capped
  to the viewport.
- **Landscape phone:** the desk dock's strip scrolls sideways there, which
  clipped button-anchored panels (projects, notifications, Sound) and ran
  them off the edge; they take the phone sheet on coarse+short windows, as
  the Map does.

Verified: see the PR's Verified line. Not verified: the owner's devices —
phone Map feel, landscape panels, dot hold while writing, and whether the
mid-screen float recurs are his to confirm. No script data touched.
