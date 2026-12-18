# 2026-12-15 — The tape-request migration is applied; the held-push item judged

`20261215130000_casting_tape_character_id.sql` (#1228) was applied from the merged file to production, then staging, and `production-drift.yml` reported success on the merge commit (`bcef90a5`). STATE's migration line says so. The held-push `release_after` item (3.55) was read against the code and left in the backlog with the reason: at today's account count the 96 nightly cron posts cost almost nothing, and the fix spans the timing guard, a timezone calculation, the dispatch code and the worker.

Verified: the drift run's success on `bcef90a5` after both applies. Not verified: a person using the renamed-role flow in the Casting Board by eye.
