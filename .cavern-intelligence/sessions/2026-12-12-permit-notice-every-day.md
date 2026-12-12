# 2026-12-12 — The shoot-soon permit notice names every day at a place and date (3.55)

Owner Dec 12: "up to u on the rest… then cont w work". One of the 3.55 review
findings: `internal.notify_shoot_soon_permits()` took one row per project,
location and date (`distinct on`), so when two shoot days use the same place
on the same date (a second unit, a split day) only the lowest day was named.

## Shipped
- Migration `20261212000600_permit_notice_names_every_day.sql`: the worker
  groups by project, location and date and names every day ("Day 3",
  "Days 3 and 4", "Days 3, 4 and 5"). Same signature, definer, search_path
  and grants; body only.
- **Decided:** the once-per-fact key stays `location:date`, not
  `location:date:day` as the backlog line suggested. The permit is one fact
  per place and date, so one notice naming both days says it once, and no
  notice already sent goes out again after the apply.
- Test: `notice-shoot-soon.test.ts` gains "two days at one place on one date"
  (one notice, "Days 3 and 4 shoot at DOCK on …", not repeated on a second
  run). 6 passed against the local stack.
- Fingerprint: the function's body line only.

## For the owner
Paste `20261212000600` into the SQL editor, production then staging, then
dispatch the drift check.
