# 2026-12-20: per-unit questions, on the kind's declared fields (brief/guide Slice 5)

**Decision (from `2026-12-20-brief-slice-5-role-lens.md`):** no migration and no `key@unit` rows in `project_brief`. A kind's declared fields are the questions each unit (each episode, level, guest, cut) is asked, and the answers are already `project_items.fields`. What was missing was knowing which unit has not answered what.

**What:** `unitCoverage(def, units)` in `lib/os/kinds.ts` counts, per declared question (long text notes and yes/no checks are not questions), how many units hold an answer, and names per unit what it still lacks. The Things panel (`ThingsPanel`, on the Overview tab) shows under each kind "Still to answer for your episodes: Status 1 of 2 · Air date 0 of 2" and on each unit what it needs ("needs Status, Air date"). Answering is unchanged: on the unit's card.

**Left:** feeding the per-unit gaps into the Next card and the brain (a unit's missing answer as a need); unit lenses by role; the facts engine in the format's own unit.

**Found and fixed on the way:** the Things panel read `project.type`, which real projects do not carry (the column is `project_type`), so it showed only Ideas on every project: the Anime episode/cut kinds from #1285 and the podcast and documentary kinds were never listed. It now reads `project_type` first (test added).

Verified: `tsc`, lint, unit tests (`unitCoverage`, `ThingsPanel`). Looked at in a browser (local stack, production build): an Anime project with two episodes (one with a status) and one cut shows "Still to answer for your episodes: Status 1 of 2" and "for your cuts: Episode 0 of 1", and the unset episode reads "needs Status".
