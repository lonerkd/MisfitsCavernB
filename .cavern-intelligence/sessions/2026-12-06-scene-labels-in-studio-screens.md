# Locked scene numbers on the Studio's screens (2026-12-06)

- The shared-script page and the crew call page already read `scene_label` (#1033). The rest of the Studio showed the position: the cut's script view, the shot designer, the Scenes tab's dialogs and undo lines, record links, the lined script, the breakdown's "Sc" list and the stripboard's announcements now show `sceneLabel(scene)` (A1, 12A). Sorting and printing keep the integer position.
- Not done: **locked pages** in the script PDF (page 12A for a page added after a lock). The writer lays out as it draws and keeps no page model, and revisions are not keyed by page, so it needs a pure paginator that a lock can freeze first (L).
- Not verified: a browser look.
