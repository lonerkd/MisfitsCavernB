# 2026-12-21 — P4 slice 5: the large tools walked for what a person meets first

Walked OnSet, Stripboard, Breakdown and Readiness for loading, error, empty and confirm states. Breakdown (skeleton, empty state, `confirm`), Stripboard (`confirm`, own controls) and Readiness (its own empty block) were already in the suite's language; OnSet alone showed a bare "Loading the schedule…" line, now a `SkeletonList` with the same label. The raw `<button>` rows in OnSet and Stripboard are the tools' own clock and drag controls (decided earlier, see 2026-12-21-breakdown-spec-stripboard-drag.md) and are left. P4 is finished at the level the audit set; deeper per-tool product depth is the role-suite work in 3.51/3.52.

Verified: tsc, eslint, `components/studio/production` unit tests (204); production build on the local stack, `island-onset-clock` (2) and `onset-offline` (1) passed.
