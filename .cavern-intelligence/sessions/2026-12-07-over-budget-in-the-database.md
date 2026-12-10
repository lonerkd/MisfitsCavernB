# 2026-12-07 — the over-budget alert is added up in the database

Your day's over-budget alert paged every budget line and expense of each owned project to the browser on every load. The migration
`20261207000500_projects_over_budget.sql` adds `projects_over_budget(uuid[])` (SECURITY INVOKER, so the caller's RLS decides what counts) with the
alert's own rule (plan = lines + fringes above zero, every expense counts, strictly more, in cents); `getOverBudget` in `lib/supabase/today.ts` now
makes one call. `isOverBudget` stays in `lib/today/owner.ts` as the rule's tested statement.
Verified: typecheck, lint, unit tests. **Not run (a cloud container cannot start the local Supabase):** the migration, its persona test
(`tests/integration/projects-over-budget.test.ts`), `db:types` (the one Functions line was added by hand in the generator's order), and the schema
fingerprint (`db:drift --update`). The PC database session does these, then applies the file to production then staging as written and dispatches the drift check.
