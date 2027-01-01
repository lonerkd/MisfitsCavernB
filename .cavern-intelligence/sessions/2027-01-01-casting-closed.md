# 2027-01-01 — Casting closed (4.15)

**What:** the last buildable line of wishlist 4.15, and the section closed.

- **A performer's tapes name their project while the link is open.** `20270101220000_my_casting_tapes_project_title` replaces `my_casting_tapes()` (definer, own rows only) so each row carries `project_title` while its request link is open (not closed, not expired), and null after. That is exactly what `get_casting_tape_request` already shows anyone signed in who holds the open link, so the list shows nothing the link did not. `/cast` puts the title before the date. Persona test (`casting-tape-requests.test.ts`): the performer sees the title, sees it go once the link is closed; another performer sees none of their rows; anon is refused. Ran on the local stack with the migration applied there (19 passed); the fingerprint hash was checked against `pg_get_functiondef` on that database.
- **Applied 2027-01-01** at the owner's word ("Apply it", 22:16Z), staging then production, each verified: the history row at `20270101220000`, the function's body hash equal to the fingerprint's, execute for `authenticated` and not `anon`; then the drift check on the branch. (Until his yes, the task's ruling held it: "Any migration is written, never applied; applying needs an explicit owner yes", which overrides the standing rule for that task only.)
- **Stale line corrected.** "An audition-day line in the schedule view" was already built (`ScheduleView` lists issued audition days, `auditionDayLine`).
- **Closed 4.15.** Moved to BACKLOG §1: a link per candidate (the owner chose per role on 2026-12-07), a performer's file upload and a candidate's own photos when applying (each a storage bucket in the free plan). Moved to To verify: the Casting Board by eye on desktop and phone.

**Verified:** typecheck, lint, the unit tests, the persona test on the local stack, the gate. Not looked at in a browser (owner's ruling, 2027-01-01).
