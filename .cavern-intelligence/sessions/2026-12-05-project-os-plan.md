# 2026-12-05 — The Project OS plan, the film launch checklist, the asks ledger

**Why:** the owner's direction of 2026-12-05: the film graph, the Brief and the phases become one OS that runs a project start to finish, fed by ScriptOS, fluid for any project type, with film whole and complete before launch; and "I need to be sure we actually have a proper understanding and cohesive complete execution of all my asks".

**What changed:**
- Code, Project OS slice 1's first step: `lib/os/facts.ts` is one shared read of a project's facts (`readSignals`, `readContext`, `readAnswers`): concurrent asks share a request, a landed read is reused for 5 s, an ask made after a change (`fresh`) only joins a read that started within 300 ms, a failed read is never kept, and a progress or brief change (or sign-out) forgets the reads. `useProjectProgress`, `useProjectBrief`, `useBriefAnswer` and the brain's assembly now read through it; `readSignals` and `PROGRESS_EVENT` sit in `lib/supabase/progress.ts` on the shared read, so a page that only reads the brief (the pitch) does not carry the phase engine (the first push put the pitch 1.1 kB over its bundle budget; now 520.5 of 521 kB locally).
- The owner decided the plan's four calls the same day (recorded in the plan, backlog 3.63 and the ledger). `lib/os/fact-sources.ts` (`FACT_SOURCES`, kept out of any page's bundle) names, for every fact of `project_progress` and `project_context`, its read, who makes it (script reader, person, count) and what it means, typed over both shapes so a new fact cannot be added unnamed. Measured on a fresh project's page against a local stack: 5 `project_progress`, 2 `project_context` and 2 `project_brief` requests before, 2, 1 and 1 after.
**Docs:**
- `plans/2026-12-05-project-os.md`: the plan (four layers: content, one fact store, intent, one rule engine; packs replace formats; slices 0–7; four owner calls). It absorbs the open items of 3.18, 3.57, 3.54, 3.53 and the dynamic step config plan.
- `plans/2026-12-05-film-launch-checklist.md`: slice 0. Every phase of a film, each line Built / Partial / Missing / Owner with where it lives. Film is thin on the ends: financing, insurance, music licences, deliverable specs, festival submissions, distribution.
- `asks-ledger.md`: every owner ask in one table with its state; a PR that moves an ask updates its row. Linked from `INDEX.md`.
- `backlog-detail.md`: new 3.63 (the Project OS); 3.21's B8 line was stale (per-writer reading memory has existed since `20261104000000`) and now records the owner's decision that corrections are kept per project and per writer.

**Verified:** typecheck clean; lint clean on the touched files (one old warning in `useProjectProgress.ts`); 4,637 unit tests pass (12 new in `lib/os/facts.test.ts`); the brief, guides and phases specs pass (7) against a production build on the local stack; the project page looked at in that build (renders as before; request counts above).

**Next:** the rest of slice 1 (one server read with graph counts and the brain's inputs), then slice 2, the rule engine.
