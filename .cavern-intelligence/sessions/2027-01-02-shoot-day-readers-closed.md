# 2027-01-02 — 3.18 shoot-day readers: nothing left to build

Read and closed: the readers where the day record and the number could disagree now go by the record (#2026, #2037, #2038, #2040). The remaining views (cast breakdown, scene cost, schedule versions, daily reports, stripboard) group by day number. Checked on the local stack: `move_shoot_day(project, 1, 3)` on a project with 60 scenes left 0 scenes with a link that disagrees with its number, so they show the right day right after a move. No code change, no migration.
