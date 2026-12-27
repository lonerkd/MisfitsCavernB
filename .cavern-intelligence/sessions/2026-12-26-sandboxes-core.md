# 2026-12-26 — Sandboxes, part one (BACKLOG 3.88 slice 11a)

**What:** migration `20261228000600_sandboxes`, on the shape the owner agreed on 2026-12-26: a sandbox belongs to the tool or workflow that opened it; a workflow that spans tools names them up front and gets exactly those tools' tables; caps are per tool (open sandboxes per person per project, staged changes per sandbox) under one project cap; reading the project stays shared, a sandbox holds only the changes.

- `internal.sandbox_tools` (the tools and their caps), `internal.api_tables` (which tool a table belongs to, the scopes an agent needs) and `internal.api_columns` (the columns a sandbox may insert or update, never one a person cannot write: a test compares them with the grants). One tool so far, `things`: `project_items` and `links`.
- `public.sandboxes`, `public.sandbox_changes`: read by the owner (their agents' too), by the agent that opened it only, and once shared or submitted by people who shape the project; never by an outsider. No direct writes; the agent layer's four rules on each (key `self` in `lib/api/table-scopes.ts`).
- `sandbox_open`, `sandbox_stage` (folds changes per row), `sandbox_unstage`, `sandbox_share` (people only), `sandbox_abandon`, `sandbox_versions` (event numbers only); `internal.sandboxes_expire` on a daily cron. On the §2.D allowlist.
- No foreign key from `project_events.sandbox_id` (the log is append-only), only an index.

**Verified:** see the PR's `Verified:` line. **Next:** slice 11b (check, submit, decide, review).
