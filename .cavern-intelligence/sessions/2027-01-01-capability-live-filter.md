# 2027-01-01: non-live capability keys hold nothing (deep review #1911 P3)

`capabilities.live = false` keys are seeded before any rule reads them; `my_capabilities`, the interface catalogue and the tier branches already ignored them, but `internal.member_has_capability()` answered from a craft template for any key, so a future rule going live by accident would grant early. The function's key-exists test now also requires `k.live`, so a non-live key is held by nobody (not even the project creator through this function; `my_capabilities` never lists it). Body only; signature, grants and `search_path` unchanged.

Migration: `20270102014226_capability_live_filter.sql`. Persona test (`tests/integration/capabilities.test.ts`): an owner grant of the non-live `post.write` changes nothing for Sam or Jordan; live-key behaviour is otherwise unchanged (16 existing cases still pass).

**Applied (R-M, 2027-01-01):** staging first, then production, each by `supabase db query --linked --project-ref <ref> --file supabase/migrations/20270102014226_capability_live_filter.sql` and `supabase migration repair --linked --project-ref <ref> --status applied 20270102014226`. Both verified: the function body mentions `live` and the history row is present (1).

Also in this PR (docs/comments only): `send_call_sheet_reminders()` window is UTC `current_date` (western-zone reminders can be a day late; note for 3.83) recorded in `database-and-security.md` §2.D and pinned in `call-sheets.test.ts`.

Verified: `npm run db:drift -- --update` after `supabase db reset --local` (one derive line changed), `npm run test:integration -- tests/integration/capabilities.test.ts tests/integration/call-sheets.test.ts`, targeted eslint and `npm run typecheck`. Production drift on the branch is run before merge.
