# 2027-01-02: two more cross-tool consistency checks (BACKLOG 3.58, Consistency)

- **Built, no migration:** `checkConsistency` (`lib/scriptos/consistency-checks.ts`) takes the Studio's stored scenes and adds `cut-scene-scheduled` (a scene marked omitted that still has a shoot day) and `story-days-backwards` (a present-line scene whose story day is earlier than the running previous one, in script order; flashback layers and cut scenes are left out). `ProjectConsistency` feeds it `useStudio().scenes.rows` and says nothing about either until those rows are read. Ids are stable per scene so a dismissal would survive.
- **Tests:** unit (`consistency-checks.test.ts`, `CharacterDialogue.test.tsx`), `e2e/consistency-schedule-story.spec.ts` (both findings, the flashback left alone, no sideways scroll at 390 px).
- **Left (3.58 Consistency):** dismissals for the cross-tool findings; the owner's call on Characters versus the Story tab for the checks.
