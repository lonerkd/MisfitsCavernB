# 2026-12-05 — One server read of a project's state (Project OS slice 1, second step)

- Migration `20261205000700_project_state.sql`: `public.project_state(p_project)`, SECURITY INVOKER. Signals (`project_progress`), the Brief's context (`project_context`), the brief answers and the film graph's counts in one jsonb; null for an outsider; `anon` refused. No new definer, so nothing to add to the allowlist.
- Client: `readState` in `lib/os/facts` is the one request; `readContext`, `readAnswers`, `readGraph` and `readSignals` derive from it. A server that does not have the function yet (the app deploys before the migration is applied) is read the old way, three reads, with no graph counts, so merging first is safe. A real error is not mistaken for a missing function.
- `FACT_SOURCES.graph` says what each count means; `shoot_days` in the graph is the shoot-day table, not the call sheets the other two reads count (they can differ by design).
- Measured in a browser (`e2e/brief.spec.ts`): a project page makes 2 `project_state` requests (the first read and one re-read after the page announces a change) and no separate context or brief request, from 9 requests before the first step.
- Tests: persona `project-state.test.ts` (owner, equals the separate reads, crew, outsider, a missing project, anon), `facts.test.ts` (16).
- Left (plan slice 1): the brain's own inputs (scene bundle, casting, paperwork, money) join the state; the Guide and hub panels read the graph counts instead of counting for themselves.
