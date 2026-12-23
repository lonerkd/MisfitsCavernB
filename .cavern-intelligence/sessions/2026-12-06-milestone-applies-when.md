# 2026-12-06 — milestones that apply only by the brief

- `MilestoneRule.applies` (a condition, ./rules/condition): when it is false the milestone reads as done, so a project is not asked for what its own answers rule out. Left out, it always applies. The patch an admin writes may set or clear it (`checkPatch`, `applyRuleRows`); `reads` includes its facts for "Why this?".
- First shipped use: *Submit to a festival* applies when the brief has no goal yet, or the goal includes festivals or sales; a project that answered "online release" or "portfolio" only is not asked.
- Tests: `lib/os/rules/applies.test.ts`. No migration.
- **Follow-up (same day):** Admin › Path has an "Applies when" field on every milestone (the pickers, or JSON for brief conditions; clearing it is saved as `applies: null`). A milestone that does not apply is listed as "Not for this project", reads as done, and is left out of the phase's done / total (`MilestoneState.notFor`).
- **Left:** more shipped rules that read answers.
- **Also:** a note per festival submission on the project page (`FestivalRow.notes`, already kept by the reader; the owner edits it, others read it). No migration.
