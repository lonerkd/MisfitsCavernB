# 2026-12-22: a project switches milestones and needs off (Project OS slice 2, BACKLOG 3.63)

The admin's path rules apply to every project. A project's owner can now switch off a milestone or a "missing" need it does not use: Production › Settings › **What this project tracks**. Saved as `settings.path` through `patch_project_settings` (owner only, no migration). A switched-off milestone leaves the path, the counts and the Guide step tied to it (through the format's own `skip_milestones`, for this project only); a switched-off need is dropped from the island, the hub and Readiness. It stays listed so it can be switched back on. The shared rule state is not touched.

**Not covered:** changing a rule's words or "done when" per project; the Projects list's batch read applies no project settings at all (stages and packs included, a gap that predates this).

**Verified:** typecheck, lint (0 errors), build; `vitest run lib components`: 6051 passed, 2 failed for reasons outside this change (a checkbox census that compares `/` paths and fails on Windows only; a NotificationBell test that timed out under load and passes alone, 13/13). In Chromium against the local stack the owner switched “Write the logline” off on the project page; `settings.path` held it, the picker said “1 switched off” after a reload, no page errors.
