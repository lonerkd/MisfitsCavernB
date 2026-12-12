# 2026-12-12 — Audit leftovers, the policy half (3.65, 3.64)

Owner Dec 12 01:13: "get working now, work w what u have and has been
disregarded". One migration, `20261212000100_audit_rls_leftovers.sql`,
riding solo. **Peter pastes it into the SQL editor (production, then
staging) after merge, then the drift check.**

## Shipped in this PR
- **A hidden media item's title no longer reaches crew** (#1058). Its
  film-graph entity (the label is the media title) is readable exactly
  when the media row is: `entities read` asks `EXISTS (select 1 from
  public.media ...)`, which runs under "media view", so no definer
  function was needed. A first try with `NOT EXISTS (... hidden ...)`
  did not work: the subquery is itself filtered by RLS, so crew never saw
  the hidden row and the test failed. `media update` gains the same hidden
  test as `media view`, so crew cannot rename a hidden item.
- **A dismissed performer cannot withdraw and resend as new** (#1065,
  #1068). The sender deletes their own tape only while it is `new`; the
  team deletes any. The old persona test asserted the opposite; it now
  asserts this, and the stale session note is corrected in place.
- **Casting notes, auditions and history follow Decide casting.** They
  were the owner's alone while every other casting table answers to
  `casting.decide`, so a crew member who could cast someone had the
  history line refused. Writers are pinned (`created_by`, `actor_id`).
  The Casting board shows the note and audition controls to whoever
  decides casting, and its refusal texts say so.

## Review (RULES 11, `code-review` skill on the diff)
- **Fixed:** a decider could move a note's or an audition's author with an
  update (the WITH CHECK said nothing about `created_by`). Two
  `*_keep_author` triggers, the same shape as the audition days' and
  slots', keep it; the persona tests try it and fail without the trigger.
- **Fixed:** the toast when the history line does not save now says that
  line did not save, not a vague "did not keep this one".
- **Left as is:** `created_by` / `actor_id` may still be null on insert
  (the columns have no default; adding one changes every caller, a
  later slice). The media EXISTS in `entities read` costs a lookup per
  media entity; the RLS on `media` is keyed by project, so it stays
  cheap at the sizes the suite has, and an EXPLAIN on a large library
  is the check if a graph load ever slows.

## Verified
`supabase db reset` from every migration; `npm run db:drift -- --update`
twice (stable); the whole persona suite, 161 files / 1,169 tests, against
the local stack. Unit: typecheck, lint, the full `npm run test` (663 files) and `npm run build`, on top of #1121.

## Not done here (owner call)
Schedule versions for a crew member holding only `schedule.write`
(3.51 note marks it an owner decision). The count fixes (omitted scenes
in role counts, the shoot-soon notice's day number) are the next PR.
