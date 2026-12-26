# Session - 2026-12-26: syncing a script after a place was renamed (BACKLOG 3.18)

**The bug:** rename a place on the Locations screen (the headings keep the old name), then sync a script with a changed scene under that name: `ON CONFLICT DO UPDATE command cannot affect row a second time` (code 21000). The scene's own trigger makes the place for the old name; that insert fired `project_locations_link_scenes`, which updated scenes of the very statement being upserted.

**The fix (migration `20261226180000`, own PR, not applied to production or staging):** the pick-up trigger runs only outside any trigger (`WHEN (pg_trigger_depth() < 1)`, the pattern the shoot-day trigger uses), so a place made directly still picks up the scenes already using its name and a place made by a scene's trigger does not touch the statement's own rows.

**Verified:** `tests/integration/place-rename-sync.test.ts` failed with the error above before the migration and passes after it, on the local database; `place-rename-scripts` and `locations` integration tests still pass. Apply to production, then staging, then the drift check, on the owner's go.

**2026-12-26:** the migration now says `CREATE OR REPLACE TRIGGER` in place of dropping and remaking the trigger (owner's call: the same result, nothing dropped, so the database tool had no question to ask). Applied to staging and production; the trigger on both reads as the fingerprint has it.
