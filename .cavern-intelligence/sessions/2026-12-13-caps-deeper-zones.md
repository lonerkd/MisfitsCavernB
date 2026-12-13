# Caps deeper tool-internal zones (2026-12-13, lane B)

The named remainder from the Caps-layer backlog entry: the things *inside*
tools now own the digit row while hovered, focused or pinned, via
`PillZone` wrapping the thing itself (no wrapper box, no pixel moved).
Every descriptor action calls the same handler as the row's own button;
destructive actions route through their existing confirm, and the one
confirm-less destructive control (timesheet remove, undo-only) stays off
the digits.

- **Mood boards** (`BoardsPanel`): board tabs (2 open; on the open board
  3 rename, 6 share-link toggle, 9 delete-board through its confirm) and
  board cards (2 select, 3 edit note, 7 bring to front, 9 remove from
  board through its confirm; edit/front/remove only when the board is
  editable).
- **Money** (`MoneyView`): spend rows (1 mark paid, 9 remove spend
  through its confirm) and timesheet rows (1 approve, 9 reject — only for
  whoever may decide, only while submitted; remove deliberately absent).
- **Share** (`ShareTab`): visibility options (6 set visibility, owner
  only, never for the current one), the live share-link box (6 copy link,
  2 preview), lookbook rows (toggle on 1, same `setShared` as the row's
  switch; absent when the switch is disabled).
- **Stripboard** (`StripboardView`): strips (2 open scene card, 1 mark
  next status, 9 move to next day, previous-day move fills 3 — both moves
  are secondary `more` acts, so the keys are the same on every strip).
- **Breakdown** (`BreakdownView`): element rows and scene-sheet chips
  (2 open/close element, the row's own toggle).

Census honesty fix riding along: `lib/island/coverage.ts` only ever read
`usePillZone(` calls, so every `<PillZone>` zone — 31 of the 33 now
registered — was invisible in the generated `island-coverage.md`. The
parser now reads JSX descriptors too (conditional and null included), the
reference is regenerated, and the keymap census names the new zones per
Studio context.

Verified: `npm run typecheck` (app + e2e) clean; `npm run lint` exit 0
(8 pre-existing warnings, none in changed files; no suppressions added);
targeted vitest (coverage, keymap, slots, PillZone, new ShareTab/MoneyView
handler tests, money and breakdown neighbours) green, and the whole
`components` + `app` suites green (203 files, 1212 tests);
`npm run build` clean; `npm run island:coverage` regenerated;
`npm run sync-intel` clean. The full 879-file suite did not finish in this
VM (killed at ~9 minutes with no failures shown) — CI runs it whole. New handler tests prove hover publishes the
zone and its controls fire `setVisibility`/`copy`/`setShared` and
`markPaid`/`remove` (confirm asserted)/`decide`. The e2e Caps spec gains
a share-visibility zone journey (hover the option, 6 sets it, the link
goes live) for the local stack.

Not verified: the new zones in a real browser (hover outline, deck
naming, digit presses on boards/strips/money) and the e2e journey against
a local Supabase stack — both want the owner's feel-check / the scheduled
e2e run.
