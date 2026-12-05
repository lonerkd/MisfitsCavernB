# 2026-12-05 — The Path's rules: the brain's needs, and "Read from" on the Guide

**Why:** Project OS slice 2 (BACKLOG 3.63; design https://claude.ai/artifact/UWMH9PPFWSSm7kyN3wtaDf), steps 3 and 5. Follows the first step (conditions, milestones and Guide checks as data).

**What changed:**
- `lib/os/rules/needs.ts`: one rule per reader in `lib/brain/needs.ts` (15 readers). A need names things ("Cast MAYA, 4 scenes blocked"), so the finding stays a small named reader in code; the rule around it is data: label, capability, owner-only, place, the inputs it reads, and `off`. `lib/brain/needs.ts` now takes label, capability and place from the rule (`ruled()`), carries `rule` on every need it builds, and drops needs whose rule is off. The hand-kept scene place table is gone.
- `lib/guides/engine.ts`: each step carries `reads`: for a step that ticks itself, the facts it read and the values it saw. The Guide shows "Read from: <what the fact means>: <value>" under it (`FACT_SOURCES` supplies the words).
- `performance-budget.json`: `/projects/[id]` 507 → 509 and `/projects/[id]/pitch` 522 → 524 kB (the rules and fact words travel with the Guide).

**Verified:** `lib/os/rules/rules.test.ts` (every reader has one rule, rules are plain data, every need carries its rule and takes its label, capability and place from it, a rule turned off never surfaces); `engine.test.ts` (reads and values; a hand tick reads nothing); the existing needs, rank and island tests pass unchanged. Typecheck, lint, the full unit suite, the build and the bundle budget ran clean. In a browser against the local stack, `e2e/guides.spec.ts` (new assertion: "Read from: A logline of at least ten characters is written: yes") and `e2e/brief.spec.ts` pass; I looked at the Guide: each self-ticking step shows its "Read from" line under "Ticks itself when the work is in."

**Next:** the `path_rules` table and Admin › Path (migration, rides solo): an admin edits words, thresholds, who and where, and turns a rule off; the evaluator reads the table over the shipped set.
