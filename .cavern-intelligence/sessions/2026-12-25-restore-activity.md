# 2026-12-25: a schedule restore says which version in the activity feed (4.10)

`ScheduleVersions` calls `logActivity` after a successful restore ("restored the schedule version “<label>”", scoped to the project; no migration). Test in `ScheduleVersions.test.tsx`. 4.9's "Scene Breakdown table numbers by position" was stale (no such table exists in the code) and is removed from the entry.

Verified: `vitest run components/studio/production/ScheduleVersions` (2 pass). Not verified: a person looking at the feed after a restore in a browser.
