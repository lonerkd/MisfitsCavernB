# 2026-12-13 — Zone long-press: the phone pin, built for real

Owner (16:03, rooms screenshot, #general/legal/script-notes boxed):
phone zone access is hold, tap stays normal — "make sure it's perfect."

**Audit, honestly:** zone long-press did not exist. `PillZone` merged
only mouseEnter/Leave/click/focus/blur; the only phone holds in the
suite were the pill's 550ms cheat-sheet press and the Map's 550ms
open-beside press. Earlier "phone long-press" wording meant the pill.

**Built in the shared layer** (`usePillZone` in `lib/os/PillContext.tsx`,
merged by `PillZone`, so every zone gets it — Lounge `ChannelRail`
rooms included; the two direct hook consumers, editor scene cards and
Studio crew cards, wire the same handlers):

- Touch/pen hold still 480ms pins the zone — the identical state a
  click-pin produces (`data-mc-zone='selected'`, deck shows that zone's
  controls). Tap is untouched.
- Feedback: `[data-mc-pressing]` ring + slight settle from touch-down
  (house `--accent`/`--dur`/`--ease-expo` tokens; reduced motion keeps
  the ring, drops the scale), one guarded `navigator.vibrate(12)` at
  the threshold.
- Slide >10px, second finger (any zone), pointercancel or leaving
  cancels into scroll; text fields (input/textarea/select/
  contenteditable) are never hijacked; mouse never arms it, so desktop
  hover/click-pin and drags are unchanged.
- Selection and the iOS callout are held off for exactly the press
  (attribute-scoped, restored on release/cancel); the browser's
  long-press menu is held off during a press.
- Release after a fired hold swallows exactly the one synthetic click
  (capture-phase, self-removing, 700ms expiry) — the child's tap and
  ancestors stay silent, a later real tap works. Nested zones: the
  deepest claims the press. Timers/suppressor die on unmount.

**Verified:** `components/island/PillZone.test.tsx` 13 tests (hold
fires once at threshold, wobble tolerated, >10px cancel, early release
= tap only, no double-fire, second finger + pointercancel, input/
contenteditable, mouse, context menu, unmount, reduced-motion CSS);
e2e touch hold added to `e2e/island-caps-layer.spec.ts` (CDP touch:
hold pins without navigating, tap still opens — rides the local-stack
run). `npm run typecheck` clean (app + e2e), `npm run lint` 0 errors
(8 pre-existing warnings, none in touched files; suppressions
untouched), `npm run build` clean. Full `npm run test`: 5,658 passed;
4 failures under parallel load (matroska, Spotify, two ScriptOS corpus
files — none touched by this change) all pass re-run alone, the
matroska one needing only a longer timeout on this VM.

**Not verified:** the owner's device feel-check — hold timing, ring/
settle weight, vibrate on his phone, iOS callout absence, rooms rail
scroll-vs-hold in the hand. That check is owed before this is called
perfect.
