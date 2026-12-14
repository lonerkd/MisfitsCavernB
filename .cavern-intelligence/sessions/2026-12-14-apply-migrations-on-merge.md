# 2026-12-14 — Migrations apply themselves on merge

Owner asked for merged migrations to be applied automatically, after the drift check had been red Dec 6–14 because hand-applies lagged or differed from their files (`sessions/2026-12-14-drift-reconciled.md`).

**Built.** `apply-migrations.yml`: on a push to `main` that adds a file in `supabase/migrations/`, `supabase db push --include-all` to staging, then production (`production` environment), then it calls `production-drift.yml`. `production-drift.yml` lost its push trigger (it raced the hand-apply and went red on every migration merge) and gained `workflow_call`. RULES 5, `database-and-security.md` §3, `tools-and-access.md` §7 and STATE's landing line now say the workflow applies migrations and nobody hand-applies a merged file.

**History repair (owner yes, 2026-12-14).** `db push` decides what to run from `supabase_migrations.schema_migrations`. Production listed only 5 of the 216 files under their own version (236 rows, most under the time they were hand-applied); staging, 205 rows in the same state. Without a repair the first run would have re-run ~211 old files. Staging: the old rows were copied to `supabase_migrations.schema_migrations_before_20261214`, then the history was set to exactly the 216 file versions (rows only; no schema change). Production gets the same repair before this PR merges; until it has, a run would re-run old files on production. Before the repair both schemas were compared with `supabase/schema.fingerprint`: production matched in all 3808 lines; staging differed in one, the body of `internal.notify_milestones_near()` (production has the `20261212000200` version).

**Owner to do.** Add the `STAGING_MIGRATE_DB_URL` and `PRODUCTION_MIGRATE_DB_URL` secrets (session-pooler URLs for `postgres`); optionally require a reviewer on the `production` environment.

Verified: fingerprint compared by category hash on both databases through the Supabase connector; history row counts after the repair; `check-state-facts`. Not verified: a real run of `apply-migrations.yml` (it needs the secrets and a new migration file; `workflow_dispatch` with nothing new to apply is the first safe test).
