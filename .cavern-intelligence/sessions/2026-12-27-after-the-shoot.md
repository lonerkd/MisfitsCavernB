# 2026-12-27: After the shoot on My calls (BACKLOG 3.51, slice 18)

- **Built, no migration:** `getAfterShoot` (`lib/supabase/today.ts`) reads the performer's own castings (`crew_user_id`), their projects' spotting records and dated call sheets through RLS, and `afterShoot` (the merged pure logic) decides; `/call` shows **After the shoot**: per project, the open ADR and walla lines for a character they play, or "Nothing more is asked of you here" once the shoot is over and nothing is open. A project whose records are closed to them is left out, never guessed.
- **Your tapes already exists** as `/cast` (`listMyTapes`, withdraw), so the pack's "Your tapes on /call" is not duplicated.
- Tests: `e2e/after-the-shoot.spec.ts` (a performer sees their character's ADR line and not another character's); `performer-calls` still passes.
- **Left (slice 18):** pickup days (needs the performer's scenes per project) and the role-shaped lists on the day-at-a-glance card (`getRoleWork`, `roleWork` is built).
