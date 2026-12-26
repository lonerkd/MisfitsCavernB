# 2026-12-26: the agent reads (BACKLOG 3.88 slice 10, P10a)

Build pack 10-13 M10′, the migration half of slice 10. #1714 already made `internal.agent_policy` (fail-closed on an
unknown value), `public.agent_can` and the event log without a foreign key to agents (Π2, Π3, Π5), so this file holds
only the two reads the screens and the session module need.

- `20261227050000_agent_reads.sql`: `public.agent_whoami()` (the calling agent's own name, kind, expiry and grants on
  projects that have not switched agents off; null for a person, a revoked or an expired agent) and
  `public.project_agents(project)` (every agent granted onto a project, for its creator, from a person's request only;
  never a token column). Both definer, both on the §2.D allowlist, both refused to signed-out callers. No table changes,
  so the per-table agent layer needs no new rule.
- `tests/integration/agent-reads.test.ts`: whoami for a person, for each of two agents, with a project switched off or
  set to an unknown value, and for revoked and expired agents; project_agents for the creator, for crew and an outsider,
  refused for an agent's request, its column list pinned, and neither function callable signed out. The account-deletion
  case Π2 asks for is already in `agents.test.ts`.

**Rollback:** a forward migration that drops the two functions (no data).

**Verified:** applied the exact file to staging (srltiosyxvvtlsitiqqy); the fingerprint's four lines are staging's
own. `npx tsc --noEmit` and lint clean. The persona file runs in CI's `database` job.
