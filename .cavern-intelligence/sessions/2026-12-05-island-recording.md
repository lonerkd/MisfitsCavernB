# 2026-12-05 — the island holds a recording (wishlist 4.1)

A voice memo used to be recorded inside Capture's sheet, so closing the sheet or moving to another page stopped it, and
nothing outside the sheet could show it. Now:

- **One recorder for the suite** (`lib/pocket/recorder.ts`), React-free like the activity store: start (with or without
  dictation), stop, the finished memo held until Capture takes it. Capture's recorder screen is a view over it.
- **The island holds it**: an activity `recording` ("Recording", a clock updated each second, Stop). The dock and the
  compact dock already showed activities; **the phone's pill now shows one too** (`MobileTabBar`), but only work that
  must not be lost (priority ≥ 60: a call, a recording, an upload), with its first control.
- **Stop on the island opens Capture** (`mc:capture-open`, heard by the pill and the compact dock), which keeps the memo in
  the chosen project, as Capture's own Stop does.

Design calls made without the owner (from the island-at-every-size plan, step 2, which already put activities on the
pill): one held activity on the pill, only those three kinds; recording still starts only from Capture.

Tests: `lib/pocket/recorder.test.ts` (clock, Stop from the island, a stop from Capture does not reopen it, a blocked
microphone), a pill case in `MobileTabBar.test.tsx`, `e2e/island-recording.spec.ts` (a phone, Chromium's fake
microphone: record, close Capture, the clock moves on the island, Stop, the memo is in the project's media).

Not done: video clips in the same recorder; a full page reload still ends a recording.
