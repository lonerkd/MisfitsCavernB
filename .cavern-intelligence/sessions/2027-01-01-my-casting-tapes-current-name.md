# 2027-01-01: the performer's My tapes list shows the character's current name

Deep review #1911 P2: `listMyTapes` and `countNewTapes` in `lib/supabase/casting.ts` read `casting_tape_submissions.character_name`, which keeps the name typed when the tape was sent. After a character rename (the linking migration `20261215130000` made requests and tapes carry `character_id`, and its request/submit functions already resolve the current name), the performer's `/cast` page still showed the old role.

- New migration `supabase/migrations/20270101061500_my_casting_tapes.sql`: `public.my_casting_tapes()` (STABLE SECURITY DEFINER, `search_path = ''`, returns jsonb; revoked from PUBLIC/anon, granted to authenticated) returns up to 200 of the caller's own `casting_tape_submissions` newest first, with `character_name = coalesce(characters.name via (character_id, project_id), stored character_name)` and id/name/url/note/status/created_at. Only `s.user_id = (select auth.uid())`; no other performer's rows and no project title.
- `lib/supabase/casting.ts`:
  - `listMyTapes()` keeps the signed-out guard then calls `rpc('my_casting_tapes')` instead of selecting `character_name` directly.
  - `countNewTapes(projectId)` selects `character_id, character_name`, reads `characters.name` for the linked ids (RLS lets project readers read them; on any miss it falls back to the stored name) and groups by the current upper-case name. The cast tool only sums the map today, but per-role keys are now the current names.
- `supabase/schema.fingerprint` (+2: function, grant) and `lib/supabase/database.types.ts` (+1 `my_casting_tapes` entry) regenerated.
- `database-and-security.md` §2.D row for `my_casting_tapes()`.
- `tests/integration/casting-tape-requests.test.ts`: in the rename test, after renaming JUNO to JUNO ROSE the performer's `my_casting_tapes()` returns JUNO ROSE, another performer's list does not contain the tape, and anon is refused; after the character is removed the list falls back to JUNO.

**Applied (R-M, 2027-01-01):** staging then production via `supabase db query --linked --project-ref <ref> --file supabase/migrations/20270101061500_my_casting_tapes.sql` and `supabase migration repair --linked --project-ref <ref> --status applied 20270101061500`. Verified both: public function `my_casting_tapes` present (1), history row 1. Production drift workflow on this branch: run 53099124066, green.

Verified locally: `npx vitest run -c vitest.integration.config.ts tests/integration/casting-tape-requests.test.ts` (19 passed, includes the new assertions), `npm run db:drift` (no drift, 4965 objects), `npm run typecheck`, `npx eslint` on casting.ts + the test (exit 0), `npm run db:types` (new RPC typed). No UI code changed; `No e2e update needed: database RPC and client data-source change only; the /cast page markup is unchanged and no e2e specs touched.`
