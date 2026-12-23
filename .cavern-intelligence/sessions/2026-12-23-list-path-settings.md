# 2026-12-23: the Projects list counts each project's own path (BACKLOG 3.63)

The list's batch read (`fetchProjectsSignals`) applied no project settings, so a card could disagree with its project's page: skipped or renamed phases, companion formats, a format's added stages and switched-off milestones were ignored, and the admin's rule edits reached it only after some project page had been read. It now reads each listed project's settings and the path rules alongside `projects_progress`, and shapes them with the same function the single read uses.

**Not covered:** a pack milestone that counts the project's items still reads as undone in the list (the list does not tally items).

**Verified:** `vitest run lib` and the project, studio and community components (5269 passed), typecheck, lint (0 errors), build; in Chromium against the local stack a list card went from “0 of 5 done · Next: Write the logline” to “0 of 4 done · Next: Start the script” once the project switched the logline off, no page errors.
