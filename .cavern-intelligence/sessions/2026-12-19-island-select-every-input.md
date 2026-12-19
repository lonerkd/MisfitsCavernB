# 2026-12-19 — Selecting on the island: one model for touch, mouse and keyboard

Owner (Dec 19): audit "the 3D touch thing" — the phone hold that highlights
a thing — and how selecting works on touch, mouse, hover and keys 1–9;
offer a way in that does not need Caps Lock, "like a hold".

## What each input did before this PR (read from the code)

- **Touch:** a hold (480 ms) on a zone rang, pinned it and asked for
  `navigator.vibrate`, which Safari on iPhone does not have — so no tick on
  an iPhone. The island showed the thing's controls for 2.8 s and then went
  back to rest; the only way back was to know to tap the island. On the
  collapsed phone island those controls sat in one clipped row, so the third
  and later ones could be cut off.
- **Mouse:** hover previewed, click used and selected. Moving from a hovered
  card down to the island dropped the card on the way (mouse-leave), so the
  deck showed the page's controls, not the card's: hover-then-island was a
  dead end unless you clicked first. No hold.
- **Keyboard:** focus is hover; Caps Lock + 1–9 acts on it. Without Caps
  Lock only Alt+1–9 (zones) and Ctrl+Alt+Q–P (apps) existed; no way to bring
  the deck up on keys.
- **Every input:** a selection was never let go of except by leaving the
  page. Each selected thing kept its outline (`data-mc-zone="selected"` was
  never removed), so selecting card A then card B left both outlined; a
  selected card that was deleted or unmounted kept its controls on the island.

## What changed

- `lib/os/PillContext.tsx`: the provider remembers the selected zone and
  tells it when it is no longer selected (`release`), so the outline goes;
  `dropZone` on unmount / descriptor gone lets go too; Esc (outside a field,
  no dialog open) and a click/tap on empty page let go (a scroll is not a
  click); `pinHeld` marks a selection made by a hold; `adoptLinger` lets the
  island take up the thing the pointer or focus just left (900 ms).
- The hold now works for a mouse too (main button, no modifier, 700 ms, ring
  after 200 ms, text selection untouched), so "hold to select without
  opening" is the same on every pointer.
- `lib/os/haptic.ts`: vibrate where it exists, a hidden iOS 18 switch tick on
  iPhone.
- `components/shell/EcosystemTaskbar.tsx`: a held selection keeps the context
  controls up; an × on the island lets go; pointer-enter and focus-in adopt
  the lingering thing; the collapsed phone row wraps for a held selection.
- `lib/island/layerHold.ts`: hold Ctrl (default; Alt, Shift, ⌘ or off in
  Settings › Island, stored as `ui_prefs.keymap.island.hold`, no migration —
  the validator already accepts a short string there) on its own for 500 ms,
  let go, and the deck takes keys as with Caps Lock; Esc, a second tap, 12 s
  idle, focus into a field or a page change end it. Ctrl with any other key,
  a click or a wheel stays the ordinary shortcut.
- Caps Lock itself is a choice too (owner, Dec 19: "add caps lock to that setting as well"): Settings › Island › Caps Lock "Turns the keys on" or "Types capitals only" (`ui_prefs.keymap.island.caps = 'off'`), beside the hold key (Ctrl, Alt, Shift, ⌘ or none).
- Census (`keymap-census.ts`), bible (`01-shell.md`) and Settings copy name it.

## Verified

`npm run typecheck`, `npm run lint` (0 errors, the 8 standing warnings, none
in touched files), `npm run build`, `npm run budget` (57 pages within),
`npm run test` (see the PR line). New tests: `components/island/PillZone.test.tsx`
(mouse hold, modifier/right button, stale outline, Esc, click outside, unmount,
pinHeld, linger, iPhone switch tick) and `lib/island/layerHold.test.ts`.

## Not verified

The island e2e spec could not run: this container cannot pull the local
Supabase images. Not looked at on a real phone: the hold's feel, the iPhone
tick (the switch trick is iOS 18+ and may need a direct user gesture), the
wrapped phone row, and Firefox/Windows behaviour of a lone Ctrl hold.
