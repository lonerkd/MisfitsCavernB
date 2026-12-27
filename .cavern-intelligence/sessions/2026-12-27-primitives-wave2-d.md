# Session - 2026-12-27: primitive adoption, Wave 2, batch D (BACKLOG 3.73)

Three files onto the shared controls: the project hub's `VisibilityPicker` (a raw select to `Select`), the owner's `ViewAs` switch (hand-made button group to `SegmentedControl`, which now fades at an overflowing edge) and the editor's `SyncStatusChip` retry ("Sync now" to `Button`). Same labels, roles and handlers; the "View this project as" group name that the view-as specs use is kept. Baseline and design census shrunk.

**Verified:** typecheck, lint, the projects and SyncStatusChip unit tests, a new `ViewAs` test (the owner view is pressed, a click switches). Follow-up: a 390 and 1440 px look, and a run of `e2e/view-as.spec.ts` and `view-as-role.spec.ts` on a production build.
