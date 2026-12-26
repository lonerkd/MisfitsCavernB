# Session - 2026-12-26: a character's arc beat writes the scene's id (BACKLOG 3.79, first writer on `20261226200000`)

M1's columns are live on staging and production. `addBeat` and `updateBeat` (`lib/characters/arcs.ts`) now resolve the typed scene reference to `character_arcs.scene_id`: `matchSceneRef` links only when exactly one scene's label (or number) is that name (branched scripts repeat numbers; those stay unlinked, as in the backfill), and an edit sets or clears the id with the text. The text stays as the label. No migration (the migration's own text-follows trigger stays as the net for any other writer).

**Left (S each):** `project_beats.linked_scene_id` (writers in `lib/supabase/studio.ts`, some through the offline queue) and `jobs.character_id` (the job form); the readers (arcs showing the scene's current name, Today/brain counts by id).

**Verified:** typecheck; `lib/characters/arcs.test.ts` (10, new `matchSceneRef` cases); `tests/integration/arc-scene-id.test.ts` against the local stack with the migration applied there (link, clear on an unknown name, relink).

**Also found (3.18, shoot-day readers):** `call_sheets.shoot_day` and `shoot_day_id` cannot diverge: the trigger `call_sheets_link_day` derives the link from the number on insert and on a number change, so the Today owner readers that join sheets to days by number (`getOwnerData`, `getUnackedSheets`) read the same rows by link. Moving them is churn with no behaviour change; they are not worth a PR. The readers that do differ are those on `scenes`, where the link is the truth (done: director's day, looks day). `project_beats.scene_number` has no writer in the app (nothing to link); `jobs.character_id` is written in the casting files (another lane's).
