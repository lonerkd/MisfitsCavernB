# 2026-12-11 — Run C part 2: the Apple scale audit (3.69 §8)

Owner doctrine (Dec 11, 02:32): maximize workspace on mobile, smooth with
Apple UI across Dynamic Island / notch / home-indicator generations —
geometry read from safe-area insets + dvh/visualViewport, never device
tables; slim frosted bars; every floating surface declares anchors per
input state; one token scale phone/iPad/desktop. This is the filed build:
census + chrome measurement + anchor matrix + rotation/keyboard specs,
with the proven gaps fixed. Reproduce: `node scripts/apple-scale-census.mjs`.

## Census (app + components + lib, 1050 files, before → after)

- Viewport units: **107 vh → 0**; dvh 23 → 137 (svh 2, landing hero). vh is
  the large viewport — a 100vh page on iOS Safari is taller than the visible
  screen and centres under the toolbar. Every `100vh`/fractional vh is dvh.
- Chrome room magic: **76px written out 7× → 2** (the token definition and
  a progress card's min-height). One scale in globals.css:
  `--mc-safe-bottom/left/right` join `--mc-safe-top`; `--mc-dock-gap` 14
  (= `GAP_BELOW` in lib/island/scale.ts, test-kept equal), `--mc-pill-gap`
  10, `--mc-chrome-room` 76 / `--mc-chrome-room-landscape` 64,
  `--mc-touch` 44 (the coarse rule now names it).
- Fixed surfaces in files that never read an inset: **37 files → 24**.
  Fixed: toasts, confirm/report/shortcuts modals, command palette, split
  bar, nav drawer + top bar, entity card, Map sheet, mobile sheet,
  continue card, visualizer mini, island/pill/split-island anchors,
  BottomSheet foot. Remaining 24 are mostly editor modals/menus anchored
  to a measured rect or a scrim, public portfolio veils, cursor/grain —
  filed in 3.69, ratcheted shrink-only.
- Sub-44 CSS heights: 158 (desk sizes; the coarse-pointer rule lifts
  buttons/roles to `--mc-touch` !important). Ratcheted, not swept.
- Breakpoints: 17 rungs (760×22 phone, 820×8 phone-layout, 500×4
  landscape-short are load-bearing; 640×8, 1100×5, rest component-local).
  Pinned as a set — a new rung needs a reason.
- Workspace model (viewport − safe-top − chrome room − safe-bottom):
  iPhone portrait 683/852 (80.2%), landscape 308/393 (78.4%), SE 571/667
  (85.6%), iPad 1066/1180 (90.3%), desktop 830/900 (92.2%).
- Per-page chrome measurement: `scripts/mobile-audit.mjs` now reports
  `chromePx`/`chromePct` per route (fixed bars at rest / viewport),
  report-only beside the existing ratchet counts.

## Proven gaps fixed

- **Map sheet sat an inset too low**: `bottom: island-height + 26px` never
  added the home-indicator inset the island itself clears — on a
  home-indicator phone the Map overlapped the island by ~34 pt. Now
  island-height + dock-gap + safe-bottom + 12, capped at the visible height
  (`100dvh − safe-top − island − gaps`, scrolls inside only when landscape
  or keyboard leaves less room than the floorplan), compact sides clear
  the landscape insets.
- **Toasts under the chrome**: `bottom: 32; right: 32` sat under the
  pill/island and inside the home indicator on every phone. Now above
  max(taskbar reserve, chrome room) + safe-bottom + `--kb`, sides clear
  the insets, width fits small screens.
- **Modals**: confirm/report/shortcuts/command-palette padding now carries
  all four insets + `--kb`; panels cap at the visible height and scroll
  inside (landscape keyboard no longer hides their actions).
- **Split bar** was 48 px fixed at the viewport top — under the Dynamic
  Island in portrait. Slim 48 + safe-top clearance, side insets; pane bar
  side insets. Split-island menu 46vh → dvh minus safe-top.
- **Continue card** floated at bottom 24 on a desk, under the island
  reserve; now above `--taskbar-height` + safe-bottom. Mobile sheet and
  nav drawer gain side/bottom insets; entity card top/right/bottom insets.
- Frosted keeper untouched; no bar grew — clearance is inset + token.

## Anchor matrix (surface × state)

| Surface | Rest | Keyboard up | Rotation / landscape | Split |
|---|---|---|---|---|
| Island dock | dock-gap + safe-bottom, side insets | steps aside (`data-typing`) | compact manners ≤500px tall, strip scrolls | slim parent island, same anchor |
| Phone pill | pill-gap + safe-bottom | slides off (`hidden`) | island takes over | — |
| Map sheet | island-height + dock-gap + safe-bottom + 12 | capped to visible height, scrolls inside | compact: inset sides, snap columns | acts on focused pane (Run A) |
| BottomSheet | foot clears max(taskbar, island + dock-gap) + inset | `bottom: keyboard`, max-height shrinks | ≤92% of short screen | — |
| Mobile More sheet | 86dvh, inset padding all sides | — (no field at rest) | side insets | — |
| Editor strip | — | fixed at keyboard top (`bottom` prop), inset sides; compact 34px landscape | compact row | — |
| Lounge composer | room = `--vvh` − safe-top − chrome room − inset | room = `--vvh` − safe-top; composer on keyboard; landscape hides top bars | split panes ≥700px after insets | listtabs hidden |
| Toasts | above chrome room + inset | + `--kb` | inset sides | — |
| Modals (confirm/report/shortcuts/palette/studio) | inset padding, cap + inner scroll | + `--kb` bottom padding (studio: visualViewport room) | cap holds | — |
| Deck | island grows upward, pages reserve resting height only | steps aside with island | strip scrolls, hints/keys off | — |

## Specs

- `lib/os/apple-scale.test.ts` (11 tests): shrink-only census ratchet
  (vh = 0, magic ≤ 2, fixed-without-inset ≤ 24, sub-44 ≤ 158, breakpoint
  set pinned), dock-gap token = reserve math, anchor pins (Map, toast,
  island/pill/split anchors, keyboard publishing), workspace > 75% per
  form factor.
- `e2e/mobile.spec.ts`: rotation + keyboard test — dock docked/on-screen
  portrait→landscape→portrait with no sideways scroll; Lounge composer
  above a stubbed 336px keyboard with `data-typing` set. **Not run
  locally** (no local stack/browser here); runs in the scheduled e2e.

## Not done / feel-checks owed

- Remaining 24 fixed-without-inset files (editor modals/menus, portfolio
  veils) — ratcheted; each needs its anchor read before touching.
- Sub-44 desk heights (158) ride the coarse rule; a per-surface sweep is
  design-wave work, not geometry.
- Phone feel-checks for Peter: Map sheet gap above the island (home
  indicator), toast position above the pill, split bar under the Dynamic
  Island, rotation in Lounge/editor, iPad split proportions.
