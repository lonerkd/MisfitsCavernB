# Session - 2026-12-27: the primitive matrix covers Card, SegmentedControl, Modal and the sheet (BACKLOG 3.89)

`/dev/primitives` gains a client part (`Interactive.tsx`): Card (plain at three sizes, acting, selected, disabled, long text), SegmentedControl at three sizes and with a long label, and the Modal opened in both shapes (modal and sheet). Every primitive is now on the page except Chip (kept out on purpose: the pill census may only shrink). The page test opens both dialog shapes. The grid now has `minmax(0, 1fr)` so an unbreakable string cannot widen the page.

Looked at in Chrome at 390 and 1440 px: no sideways scroll; cards, segments and the sheet read cleanly. A SegmentedControl whose label is wider than the screen scrolls inside itself (by design). No migration.

**Verified:** typecheck, eslint on `app/dev`, `app/dev/primitives/page.test.tsx` (3), the page opened at 390 and 1440 px with the sheet open.

**SegmentedControl after #1874, looked at 2026-12-27 (390 px and 1440 px):** the long set is held to the screen (340 px wide, scrolls inside itself), fades at the edge that hides a choice, and picking "Three" scrolled it 148 px so the chosen segment is in view. No sideways scroll on the page. The matrix's sections now use `minmax(0, 1fr)` columns so one wide control cannot widen the page, which had hidden this.
