# 2026-12-26: the agent scope map and its generator (3.88 slice 9)

The owner chose (2026-12-26, in the build-pack thread) the restrictive rule on every table for agents (build pack 7-9 O5, Branch 9-A). This PR is the code half; the migration that carries the rules is Lane B's, after the agents core (#1714).

- `lib/api/table-scopes.ts`: the 30 tables an API handler reads or a summary count needs, each with its read scope, its write scope (none for `scripts`, which agents only propose to, `project_events`, `profiles` and the read-only tables) and how a row names its project. Everything else is closed to agents.
- `lib/api/agent-scope-sql.ts`: renders four restrictive policies per mapped table (SELECT checks the read scope; INSERT, UPDATE and DELETE the write scope, so a read grant never passes a delete; pack 7-9 Λ17) and one `FOR ALL` closing policy for every other RLS table. Refuses a map table missing from the database's list.
- `scripts/gen-agent-scope.mjs <migration> [--check] | --print`: reads the RLS tables from the local stack and writes the block between the markers (`BEGIN agent scope …` / `END agent scope`). Node 22.18 or later (`.nvmrc` is 22).

Decided here: `project_crew`, `shots`, `project_tasks`, `project_documents`, `brand_rules`, `ad_references` read under `project.read`; `script_characters` names its project through its script; `profiles` and `project_formats` pass with `project.read` on any project. The summary counts that rely on tables left closed (campaigns, castings, post work, beats, revisions, portfolio) read zero for an agent; none of them is in `project.summary`'s counts.

Not here: the migration, the catalog test, persona tests with an agent token, the timing on 5,000 rows (all Lane B). The M4′ `intake_gate` table, when it lands, needs its own line (`intake.read`, key `any`) or stays closed to agents, which would break `view=sparks` for an agent.

Verified: `npx vitest run lib/api/table-scopes.test.ts lib/api/agent-scope-sql.test.ts` (19 passed, the agents-migration parity test skipped until that migration is on main); typecheck, lint, the unit suite and the build (see the PR). `node scripts/gen-agent-scope.mjs --print` not run: no local database in this container.
