# 2026-12-19 — Home's script preview reads the opening, not the whole script

**Why:** BACKLOG 3.72 (speed on the owner's account). Home's live preview showed eleven lines of the script the person
edited last, and read the whole row to do it (`select title, content`; a long draft is a few hundred kilobytes).

**What:** migration `20261219070000_my_latest_script_preview.sql` adds `public.my_latest_script_preview()` (SECURITY
INVOKER, `search_path ''`, execute for signed-in users only): the title and the first 4,000 characters of the caller's last
edited script, under the caller's own RLS. `latestScriptPreview()` in `lib/supabase/scripts.ts` replaces
`latestScriptEditedBy`; `useLivePreview` (`components/home/useHomeData.ts`) uses it. Persona test
`tests/integration/latest-script-preview.test.ts`: the owner gets the opening, an outsider nothing, a visitor is refused,
and crew removed from the project no longer see a script they edited. `schema.fingerprint` gains the function's two lines
(the body hash computed with `pg_get_functiondef` on a scratch Postgres 16, the method checked against an existing line).

**Apply:** production then staging, the file exactly as written, then dispatch `production-drift.yml`.

**Not verified:** the persona test and the migration on a local stack (a cloud container cannot pull the Supabase images);
CI's `database` job runs both, the drift check and the types check. Not looked at on a real screen.
