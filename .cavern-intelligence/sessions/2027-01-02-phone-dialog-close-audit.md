# 2027-01-02: the phone audit checks a dialog's Close against its text (3.95)

The coordinator asked for the storyboard picker's Close-over-title check to be made for every sheet and dialog. `scripts/mobile-audit.mjs` now tests, inside each visible `role=dialog` or `alertdialog`, the box of every Close, Dismiss, Cancel or Done control against every text run in the dialog, and counts overlaps as `closeOverlap` (`mobile-audit-ratchet.mjs`, a number that only shrinks; a baseline row without it allows 0; `lib/ci/mobile-audit-ratchet.test.ts`).

Result: 0 overlaps in 54 states (portrait 393, landscape, 360). The check was proved on a synthetic dialog in a browser: a title under a corner Close is reported, the same dialog with padding is not. The storyboard frame picker needs a synced scene with a shot, which the audit project cannot seed reliably (the script sync replaces seeded scenes), so it stays with `e2e/phone-dialogs.spec.ts`.
