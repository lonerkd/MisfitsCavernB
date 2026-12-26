# 2026-12-26: the project event log (BACKLOG 3.88, slice 1)

New migration `20261226120000_project_events.sql`: `public.project_events` (append-only, shapers read it), `internal.row_heads`,
`internal.project_event_horizon`, definer log triggers on 18 project tables, the read functions `project_changes`,
`project_events_since` (the replay-safe feed) and `project_event_access`, and 30-day retention on pg_cron. Built from the
owner's build pack for slices 1 to 3 (Gate 1), with three changes found while testing it:

1. **Account deletion would have failed.** `delete_my_account` runs as the person and cascades through their crew rows; the
   pack's triggers named that person on the delete event, and the event's foreign key to `auth.users` then failed, stopping
   the deletion. New `internal.current_actor()` reads the person only while the account exists; such cascades are logged as
   no one with `source = 'job'`.
2. **Retention returned the wrong count.** `prune_project_events` returned the number of horizon rows written, not the
   events removed. It now returns how many events it removed.
3. **The actor index is a full index**, not a partial one: `tests/integration/index-hygiene.test.ts` requires a full
   B-tree on every public foreign key. The log helpers' execute rights are revoked from `authenticated` too (only the
   definer triggers call them), except `current_agent()`, which later agent policies need.

**How it was checked.** This cloud container cannot start the Supabase stack (its image host is blocked), so the
migration was run on a plain Postgres 17.12 with stand-ins for `auth`, the access helpers and the 18 tables: inserts,
updates (changed columns only, no-op skipped, hashes chained), a 2,000-row set-based insert (2,000 events and heads),
masking of an outsider's write, a person leaving named, account deletion succeeding with the actor removed, the append-only
refusals (client roles, the service role, and postgres's update and truncate), shaper-only reads with the capability gate,
retention keeping the head and moving the horizon, and a project delete leaving nothing. The `schema.fingerprint` lines
were produced by `supabase/fingerprint.sql` on that database; the generated types were written by hand in the generator's
format (`xid8` reads as `unknown`). **Not run here:** the integration test file itself, `db:drift`, `db:types:check`
(CI's `database` job runs all three).

**Before production** (unchanged from the pack, waits for the owner): on staging, time a 2,000-row breakdown insert, a
200 KB script saved 100 times in 5 minutes, and a project delete with 5,000 rows; `get_advisors` shows nothing new; then
production, staging, `production-drift.yml`, STATE item 2.

**Rollback.** Stage A, keeps every event, no owner yes needed: a new migration that runs, for each of the 18 tables,
`DROP TRIGGER IF EXISTS project_events_ins|project_events_del|project_events_upd ON public.<table>` and
`SELECT cron.unschedule('project-events-retention');`. Stage B (drop the functions and the three tables) deletes
production data: only on the owner's word.
