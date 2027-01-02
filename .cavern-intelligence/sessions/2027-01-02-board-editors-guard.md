# 2027-01-02 — board grants: a granted editor no longer changes who the board is for

A review of #2017 (migration `20270102040000`, live) said the `mood_boards update` policy lets a granted editor change any column. Confirmed with a persona test: a crew viewer with a grant changed a view board's `access` to `open`. The session note of the grants already named this ("an editor may set a board's access"); it was not closed.

**Fix** (`20270102070000_mood_board_editors_guard.sql`, a new file, the applied one untouched): `internal.mood_boards_guard()` (BEFORE UPDATE on `mood_boards`, definer, revoked from everyone but `service_role`) refuses a change to `access`, `project_id` or `created_by` unless the caller shapes the project (`can_shape_project`) or there is no signed-in person (service role). Renaming and folding still go through for anyone who may edit the board.

**Tests:** `tests/integration/mood-board-editors.test.ts` gained a case trying each of those columns as a granted editor, a rename, and the owner's own access change. Full integration suite: 233 files passed.
