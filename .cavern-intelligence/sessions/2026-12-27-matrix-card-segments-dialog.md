# Session - 2026-12-27: the primitive matrix covers Card, SegmentedControl, Modal and the sheet (BACKLOG 3.89)

`/dev/primitives` gains a client part (`Interactive.tsx`): Card (plain at three sizes, acting, selected, disabled, long text), SegmentedControl at three sizes and with a long label, and the Modal opened in both shapes (modal and sheet). Every primitive is now on the page except Chip (kept out on purpose: the pill census may only shrink). The page test opens both dialog shapes. The grid now has `minmax(0, 1fr)` so an unbreakable string cannot widen the page.

Looked at in Chrome at 390 and 1440 px: no sideways scroll; cards, segments and the sheet read cleanly. A SegmentedControl whose label is wider than the screen scrolls inside itself (by design). No migration.

**Verified:** typecheck, eslint on `app/dev`, `app/dev/primitives/page.test.tsx` (3), the page opened at 390 and 1440 px with the sheet open.
