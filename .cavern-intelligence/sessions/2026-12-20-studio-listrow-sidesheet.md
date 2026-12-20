# 2026-12-20: Studio item 6, ListRow and SideSheet, adopted by BreakdownView's category lists and drawer

- **Built:** `ListRow` (a selectable dense row: marker, title with a quiet line, a figure at the end; a button that reports `aria-expanded`) and `SideSheet` (a named complementary region that stays in view) in `components/studio/blocks.tsx`, styled in `blocks.module.css`. That is eight of the eight blocks (ToolHeader, Section, ListRow, RecordCard, StatStrip, EmptyState, InlineAdd, SideSheet).
- **Adopted:** BreakdownView's element rows in every category list are `ListRow`; the element drawer is a `SideSheet` named "Element details". The row and drawer classes left `breakdownView.module.css`; same look.
- **Left:** BreakdownView's per-scene and per-day sheets, `StripboardView`, `CallSheetsPanel` and `OnSetView` do not use the blocks yet.
- **Tests:** `blocks.test.tsx` 9 (two new: ListRow press and expanded state, SideSheet landmark); `components/studio` 328 passed.
- **Browser (production build, local stack):** `breakdown-cost`, `breakdown-noticed`, `breakdown-doubt`, `breakdown-categories-phone` passed; `breakdown.spec.ts` (all steps, stripboard drag included) passed on its retry, 1 flaky. The doubt spec failed once on the first run after the stack restarted (34 s) and passed on the next.
