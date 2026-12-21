# 2026-12-21: the note for `20261027214814_activity_feed_shaper_audience`, and two stale 3.64 bullets

**The migration (2026-10-27, no note at the time):** `activity_feed` rows whose `metadata.audience` is `shapers` (paperwork changes) are readable only by people who can shape the project (`internal.can_shape_project`), everyone else sees rows through `internal.can_access_project`; the author always sees their own. The insert policy matches: a row for the `shapers` audience can only be written by a shaper, and any row naming a project needs access to it. Both policies replaced the earlier ones (`DROP POLICY` then `CREATE POLICY`, one SELECT policy per table as the rules ask). Persona coverage: `tests/integration/activity-feed.test.ts` (owner writes and reads a shapers-only row; a non-shaper's insert is refused). Doc home: `database-and-security.md` › `activity_feed`.

**3.64:** the "specs named in no doc" bullet is stale (all 207 are in the generated inventory), and the two time-of-day skips are intentional; both written into the backlog.

Verified: read the migration, the persona test and the doc; looped every `e2e/*.spec.ts` name against `.cavern-intelligence` (none missing); `npm run sync-intel`. Docs only.
