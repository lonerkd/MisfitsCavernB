# 2026-12-24: the schema fingerprint records table and column grants (3.65)

- **Gap:** `supabase/fingerprint.sql` recorded function EXECUTE grants only. An audit (2026-12-10) found grant inconsistency on three tables that no check could see; RLS held, but a table's grants are the outer wall when a policy is missing.
- **Built:** `grant table <table> <role> <privileges>` and `grant column <table>.<column> <role> <privileges>` lines for `anon` and `authenticated` (216 table lines, 70 column lines), sorted, with `MAINTAIN` left out (Postgres 17 only; production may run an earlier major, and a line it could never match would make the drift check fail forever). The snapshot was regenerated from a database rebuilt from the migrations (`supabase db reset`, then `db:drift -- --update`): the only differences are the 286 new lines, none removed.
- **Pitfall:** the first regeneration came from a local database that had not applied the newest migrations (a stale stack volume): it silently dropped `intake_items`. Always `supabase db reset` before `--update`.
- **What the snapshot shows (to read, not changed here):** nearly every table carries the platform default (all DML privileges, RLS the wall). `anon` holds fewer privileges on `call_sheet_acks` (no INSERT, UPDATE, DELETE), `script_stash` and `set_log` (no UPDATE), no SELECT on `profiles` (deliberate), and no grant at all on about 50 tables. Aligning the odd ones is a migration of its own (owner / migrations lane).
- **Not verified:** production. The drift check now compares production's grants too; it has not been run against production with the new lines, so the first run may be red for a grant that differs there. That would be the check working.
- Tests: `lib/ci/grants-fingerprint.test.ts` (3: sorted and no MAINTAIN; account tables hold no `anon` grant; `profiles` unreadable by `anon`).

Verified: see the PR's Verified line.
