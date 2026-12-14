# 2026-12-13 — Island deck order: the owner's layout

Owner, Dec 13 16:44 (photo of the Lounge desktop deck): Home furthest
left, Projects second, Search, a divider; Tool Map, Split Screen, a
divider; the remaining suite apps in logical workflow order; at the right
end, right to left, Settings, Sound, Profile, Notifications.

**What shipped.** The deck now stands exactly so, left to right:
Home · Projects · Search | Tool Map · Split | Write · Library · Prep ·
Shoot · Post · Release · Office · Lounge · Portfolio (Undo rides after
the apps when there is one — the owner did not place it, and it is not
dropped) | Notifications · Profile · Sound · Settings. The order is
registered as `DECK_ORDER` in `lib/island/keymap.ts` and pinned by tests
against the render source, the keymap registry, the cheat sheet and the
phone sheet. The compact phone dock is the same row scrolled sideways;
the phone Everything sheet follows the same clusters (Home, Projects,
Search, tools with Lounge in its workflow place, then Updates, Profile,
Sound, Settings last; Lounge's unread badge moved with its tile).

**App order, justified.** The remaining apps keep the production spine:
Write (the script) → Library (references the writing and the shoot draw
on) → Prep → Shoot → Post → Release is the making workflow in the order
work actually flows; Office (money/paperwork) closes a production after
release; Lounge (crew/community) is the social room beside the work;
Portfolio (the public showcase) is the final outward step, furthest from
creation and nearest the personal cluster. No app was dropped or
duplicated — a test asserts the deck's apps are exactly the Q–P row.

**Keymap decision.** Order is the map: Q–P still runs Home, Write,
Library, Prep, Shoot, Post, Release, Office, Lounge, Portfolio, because
Home leads the deck and the rest follow Map/Split in the same sequence —
the visual app order and the key row are one list (`SUITE_APPS`), so
deck keycaps, the Caps+? cheat sheet (read from the registry), the
census prose and Settings rebinding cannot drift. Projects keeps Tab,
Search ~, Map 0, Split \; Home keeps Q and its Shift door. Rebinds are
keyed by app id (`ui_prefs.keymap.apps`), so a stored swap means the
same apps after the move; a test pins that. Census bindings unchanged in
count (one prose line updated).

Verified: typecheck, lint, targeted + full tests, build (see PR).
Not verified: the owner's feel-check of the new row on desktop and
phone (divider placement, Undo's seat after the apps, the phone sheet's
two-wide Home/Projects tiles) — that look is his.

**Refinement, same day 16:46 — the middle expands.** The suite-apps
section is a 2–6 icon window (`lib/island/deckWindow.ts`): collapsed it
shows the current app and the next in workflow order (at the row's end
the window pulls back, still holding the current app; no current app
starts at Write). Hovering with a mouse opens it to 6 and leaving
collapses it to the remembered count; dragging (mouse) or swiping
(touch, `touch-action: pan-y`) holds the width in the hand — one detent
per button pitch (46 px at island size 1, +2 px gap, measured from a
real button so size/narrow windows stay exact), past a 6 px threshold
so a tap still opens its app — and releasing snaps to the nearest
detent (2/3/4/5/6) on the island's morph spring (stiffness 420,
damping 34, mass 0.9) and remembers the count on this device
(`mc_island_deck_apps`, the split-button/scale pref pattern; default 2,
the smaller deck). A drag suppresses hover-reopen until the pointer
leaves and returns. Anchors and the right cluster never collapse; the
island stays centred as the width animates, clipped sideways only so
name pills still rise. Reduced motion snaps with no animation. Apps
past the window stay reachable by expanding, the Map, or Caps Q–P,
which work whatever the visible count; visible keycaps are the real
(possibly rebound) bindings. Census unchanged (no new colours/spacing
literals beyond the existing gap).
