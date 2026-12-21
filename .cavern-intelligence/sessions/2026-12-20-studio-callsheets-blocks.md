# 2026-12-20: Studio item 6, CallSheetsPanel on the shared blocks

- **Built:** the panel is a `Section` ("Call sheets", a named region) with a `StatStrip` on top: shoot days, issued, draft and, when there are any, changed. The tally is `issueTally` in `lib/studio/call-sheet.ts` (pure, tested), counted from each day's `issueState`, the same state the day rows already show.
- **Honest size:** the per-day collapsed row (day, date, scenes, stamp) and the day editor keep their own markup: they are one heavy line and a long form with their own classes, not the dense `ListRow` the Breakdown uses. Forcing them onto it would change how the tool looks.
- **Tests:** `issueTally` (1, `call-sheet.test.ts`); `components/studio` and call-sheet unit run: 340 passed. `e2e/call-sheets.spec.ts` now also asserts the tally (Shoot day, Draft).
- **Browser (production build, local stack):** `call-sheets`, `call-sheet-safety`, `performer-calls` passed (4 of 4 with the edited spec's first run; the Draft assertion matched two elements, so it takes `.first()`); `call-sheets` alone 1 passed after that; `phone-studio-overflow` (43 tools at 393 px) 1 passed.
- **Left:** OnSetView, StripboardView, and BreakdownView's scene and day sheets.
