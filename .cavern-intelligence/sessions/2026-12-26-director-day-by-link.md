# Session - 2026-12-26: the director's day reads by the day's record (BACKLOG 3.18, shoot days)

`getDirectorDay` (the director's Today) found a day's scenes and its call sheet by the day's number (`shoot_day = n`); it now uses the day's record (`shoot_day_id`), the link the film graph keeps. A scene that only carries the number, with its link cut, no longer appears on the day. No migration.

**Verified:** `tests/integration/director-day-by-link.test.ts` fails on the old read and passes on the new one (local database); `today.test.ts` and `gone-scene.test.ts` pass; typecheck clean. **Left in the shoot-day move (each a few readers, per PR):** `getLookDay` and the Today readers' number maps in `lib/supabase/today.ts` and `lib/today/owner.ts`, the Studio's On set, call sheets, breakdown, money, production report and continuity; the stripboard writes the number and the trigger keeps the link, so these readers move one tool at a time. Finance and casting files wait for their open PRs.
