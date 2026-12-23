# 2026-12-05 — The Path's rules, first step: conditions as data

**Why:** Project OS slice 2 (BACKLOG 3.63; design shared with the owner: https://claude.ai/artifact/UWMH9PPFWSSm7kyN3wtaDf). The owner decided rules and steps are data that admins edit without a deploy. Before an admin can edit a rule, the rules have to stop being code.

**What changed (no visible change):**
- `lib/os/rules/condition.ts`: the condition language. Compare a count with a number or another count (`gt`, `gte`, `eq`), a share in whole percent (`share`), a flag (`is`), a word (`in`), and `all` / `any` / `not`. `factsOf` computes the facts a rule reads from the rule itself; `explain` lists the values seen (for "why this?"). Nothing is ever run as code.
- `lib/os/rules/milestones.ts`: the 30 milestones as data, each with its stage, words, place, done condition, progress and the crafts who usually do it. `MILESTONES` (lib/os/progress.ts) is compiled from it and gains `reads`; `MILESTONE_ROLES` (lib/os/phase-needs.ts) is read from it, so the roles table no longer lives apart.
- `lib/guides/steps.ts`: `auto` and `tickable` are conditions, not functions (the table read is `share` 80%); `engine.ts` evaluates them. Every step is now plain data (a JSON round trip test).
- `performance-budget.json`: `/projects/[id]/pitch` 521 → 522 kB (the crafts now travel with the milestones; 0.1 kB over).

**Verified:** `lib/os/rules/rules.test.ts` proves the rules give the old answers, done and progress, on 3,000 seeded projects (plus every scene count to 40 for the table read), that every rule reads at least one fact and only facts in `FACT_SOURCES`, and that milestones and steps survive JSON. Typecheck, lint (no new warnings), the full unit suite (4,671 passed) and the build ran clean.

**Next:** the brain's needs through the evaluator; then the `path_rules` table (migration, rides solo) and Admin › Path; then "why this?" on the Guide and the brain's next-up.
