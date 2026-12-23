# 2026-12-22: the hub's counts come from the shared read (Project OS slice 1, BACKLOG 3.63)

The project page's overview counted tasks, media and scenes with its own queries, beside the shared state read the phase panel and the brain use, so the two could disagree. `getProjectOverview` now takes those three numbers from the shared read (`readSignals`, fresh, joined with the panel's), and drops the tasks and media queries. A project the read cannot see is an error, as a failed query is. No migration.

**Left (slice 1):** the hub still reads its own scripts (empty ones count), script length, budget, milestones, crew and campaigns, which are sums or lists the state does not carry. The brain reads the rows it names (casting, paperwork, money), not counts.

**Verified:** unit tests for `lib/supabase/project-hub`, `components/projects`, `lib/brain`, `lib/os` (698 passed), typecheck, lint; production build against the local stack in Chromium: a seeded project with 2 of 3 tasks done and 2 images shows 2/3 tasks and 2 references on its hub, no page errors.
