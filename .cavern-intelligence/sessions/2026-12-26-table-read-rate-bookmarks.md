# 2026-12-26 — Table read speed, and a place for bookmarks (4.14)

- Migration `20261228000200_table_read_rate_bookmarks.sql` (unapplied; for Peter, production then staging): `set_my_ui_prefs` accepts `read_rate` (0.5 to 2, everything else as in `20261219080100`); `script_metadata.read_bookmarks` (array, at most 50, under 16 KB).
- App: a Speed select in the Sound panel saves `read_rate` to the account; `useTableRead` speaks at that speed and saves each scene's time multiplied back to normal speed. Product call made here, so the saved timings and the runtime stay right: scaled, not raw.
- Persona test `tests/integration/table-read-rate.test.ts` (owner ✅, co-writer ✅, outsider ❌, shapes refused). Specs `e2e/table-read-speed.spec.ts`, plus `table-read` and `sound-desktop` re-run.
- Bookmarks: "Bookmark this scene" and a list in the Sound panel (`lib/scriptos/read-bookmarks.ts`), spec in `e2e/table-read-speed.spec.ts`; they work once the migration is applied.
