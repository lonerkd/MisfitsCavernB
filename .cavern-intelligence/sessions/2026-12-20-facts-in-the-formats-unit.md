# 2026-12-20: the facts engine measures in the format's own unit (brief Slice 5)

**What:** a project's numbers were only script-shaped (scenes, exteriors, shoot days…). `ask_when.facts` can now also range over the things the project keeps: `units` (every item), `episodes`, `cuts`, `words` (the summed `words` fields) and `minutes` (the summed `minutes`, `runtime_minutes` and `par_minutes` fields). `lib/os/unit-facts.ts` measures them from `project_items`; `readContext` (lib/os/facts) lays them over the server's context in one shared read (a failed items read adds nothing, so the brief never fails on it); `FACT_KEYS`, `ProjectContext`, `EMPTY_CONTEXT` and the fact catalogue (`fact-sources`) name them. The admin's question editor accepts them in the "project numbers" box (`episodes >= 3`). No migration: the context is overlaid client-side.

**Left:** the runtime and shoot-days moves in the path still speak in script pages; moving them to these numbers needs a product call per format.

Verified: `tsc`, lint, unit tests (`unitFacts`, a question asked by `episodes`, `readContext` carrying the unit numbers; `lib/os`, `lib/brief`, `lib/brain` 714 passed). No screen changes: the only visible effect is that the admin's question editor accepts the new keys, which `checkAskWhen` tests cover.
