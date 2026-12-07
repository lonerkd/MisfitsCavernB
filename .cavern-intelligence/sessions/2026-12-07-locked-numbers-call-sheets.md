# 2026-12-07 — Locked scene numbers on the printed call sheet, sides and crew call page

The printed call sheet's scene table, the sides built in the panel and the crew's "my sides" page showed the scene's position (`scene_number`); they now show `sceneLabel` (12A, A1) when the script's numbers are locked, like the rest of the Studio. FDX export already carries locked numbers (`Number=` from `sceneNumbers`); FDX has no page numbers of its own (Final Draft paginates), so the locked page reference is a PDF matter only.

Verified: typecheck, `lib/studio/call-sheet-print` and `lib/film` tests (new case: 12A and A1 print). Not verified: a printed sheet eyeballed.
