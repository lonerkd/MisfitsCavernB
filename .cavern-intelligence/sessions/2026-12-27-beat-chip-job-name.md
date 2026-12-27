# Session - 2026-12-27: the readers of the beat and casting-call links (BACKLOG 3.79)

Two readers for the ids the last two PRs started writing. The scene passport (Studio › Scenes) gets a **Beats** chip counting the outline beats that name the scene, with their titles in its tooltip. The Jobs board reads the casting call's character through `jobs_character_fkey`, so a renamed character shows its current name; where the reader cannot see the character the embed is null and the posted name shows as before. No migration.

**Verified:** typecheck; `components/jobs`, `lib/supabase` and `ScenePassport` unit tests (a chip test and a renamed-character test added); the embed query against the local stack returns the join; `e2e/beat-to-script.spec.ts` (3 specs, now also checking the Scenes tab shows the Beats chip after a beat is linked) passes on a production build against the local stack; the chip's text and tooltip were asserted in the page. No e2e update needed beyond that extension.
