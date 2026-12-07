# 2026-12-06 — milestones that apply only by the brief

- `MilestoneRule.applies` (a condition, ./rules/condition): when it is false the milestone reads as done, so a project is not asked for what its own answers rule out. Left out, it always applies. The patch an admin writes may set or clear it (`checkPatch`, `applyRuleRows`); `reads` includes its facts for "Why this?".
- First shipped use: *Submit to a festival* applies when the brief has no goal yet, or the goal includes festivals or sales; a project that answered "online release" or "portfolio" only is not asked.
- Tests: `lib/os/rules/applies.test.ts`. No migration.
- **Left:** the Admin › Path editor has no field for `applies` (rows written by hand work); more shipped rules that read answers; showing a not-applicable milestone as "Not for this project" instead of done.
