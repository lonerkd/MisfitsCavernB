# 2026-12-07 — shared lookbook scene labels (migration 20261207001000)

`get_shared_lookbook` returned only the position, so the public lookbook showed 12 where a locked script says 12A, and it listed omitted
scenes. It now returns `scene_label` and skips `omitted`. The function is copied exactly from `20261207000100` with those three edits;
SECURITY DEFINER and the token rule unchanged. The crew's call-sheet page (`getCallSheetView`) already read the label and skipped omitted
scenes, so the backlog's "public call-sheet page" line was stale for that page. `schema.fingerprint` updated by hand (the md5 method
reproduced the old hash first). Persona test: `share-lookbook.test.ts` (existing case updated, one added), **not run** here (no Docker).
**To apply:** the exact file to production, then staging, then the drift dispatch.
