# 2026-12-19 — An empty title page is written by you

Owner, Dec 19, on "Should an empty title page fill its author from your profile
name?": "Use my name". From the editor walk (Dec 12): a new script's title page
had no author until one was typed.

## Shipped
- `withAuthor(tp, name)` and `accountAuthorName()` in `lib/scriptos/titlepage.ts`:
  `loadTitlePage` fills an empty author with the signed-in person's name, from
  the sign-in (Google's full name, then Discord's display name), else the
  username. Every reader of `loadTitlePage` gets it (the editor, Preview, export).
- The name is shown, not stored, until the person edits the title page; then it
  is saved with the rest.
- Clearing the author is a choice that sticks: the editor sets `noAuthor` when the
  author field is emptied, and typing a name takes it back
  (`TitlePageField` keeps the flag out of the modal's fields).

Verified: typecheck 0; lint 0 errors; `npm run test` 731 files / 5,742 tests pass,
with `titlepage-author.test.ts` (fill, keep a typed author, a cleared author stays
empty, no name; full name, Discord name, username, signed out, lookup failing);
build 0; `/editor` 602.4 of 607 kB.
Not verified: by eye on a real screen by the owner (no Chrome connected and the
local stack cannot start in this container).
