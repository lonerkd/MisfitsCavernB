# Session - 2026-12-26: the looks day reads its scenes by the day's link (BACKLOG 3.18)

`getLookDay` (wardrobe and make-up's day) matched scenes to the next shoot day by the number they carry. It now selects `shoot_day_id` and maps it: a scene linked to the day gets that day's number, one linked elsewhere never matches, an unlinked one keeps the old "unsplit means day 1" fallback. `lib/today/looks.ts` is unchanged. Still on numbers: the Today readers' maps in `lib/supabase/today.ts` and `lib/today/owner.ts`, On set, call sheets, breakdown, production report, continuity. No migration.

**Verified:** typecheck; `tests/integration/director-day-by-link.test.ts` (2 tests, local stack): a scene carrying the number but linked to day 2 stays off day 1.
