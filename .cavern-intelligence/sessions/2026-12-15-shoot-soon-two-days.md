# 2026-12-15 — The shoot-soon "two days, one date" backlog item was wrong, not the code

Backlog 3.53 (the 2026-11-23 notices) said `internal.notify_shoot_soon_permits()` skips a second shoot day on the same date and location, and asked for `day_number` in the key. Built and tested on a local stack, then CI's `notice-context-changes.test.ts` ("the permit notice with two shoot days on one date: names the lowest day number") failed: that test pins the opposite on purpose. The permit fact is "this place has an open permit on this date", so one notice per (place, date), naming the earliest day, is the design; a second notice for the same place and date would only repeat it.

So no migration: the item is removed from `backlog-detail.md` (a backlog entry the code and its tests contradict is stale, RULES). The attempt, for the record: a function redefinition keeping the old key for the earliest day and `:<day>` for later ones passed its own new case and failed this older one.

Verified: `tests/integration/notice-context-changes.test.ts` and `notice-shoot-soon.test.ts` pass on `main`'s function (the older test fails only against the attempted change, reproduced locally). No code changed.
