# 2026-12-12 — Undo everywhere a person can lose something (3.60)

Owner Dec 12: "get working now, work w what u have". A sweep of every delete
control in `app/` and `components/` against `pushUndo` / `undoableDelete`
found about 35 that took something away with only a confirm. All now come
back with Ctrl/⌘ Z, and their confirms say so.

## Shipped
- **Shared helper:** `undoableDelete` sources gain `and` (narrow by more
  columns), so a crew member's crafts and capability overrides come back for
  this project only, never their rows on another. `lib/os/undo-list.ts`
  (`putBackAt`) puts an item back where it was in a `settings` list.
- **Project hub:** crew remove, festival submissions, financing / insurance /
  distribution deals.
- **Studio:** timesheets, the on-set day log, a board's pins and a board item
  (+pins; a deleted board now brings its pins too), film items and detached
  links, character beats and relationships (cards and the editor's bible),
  transcript lines, sound references (timeline and library), notes, the brand
  kit's draft references and rules.
- **Editor:** breakdown element (+scene tags, story-day states), untag, scene
  reference unlink, stash, a cleared casting.
- **Portfolio and pitch:** a piece (+media, board, laurels), its media, its
  laurels, the pitch board's blocks. A moderator-hidden piece stays gone: its
  guard refuses the re-insert and Undo says so.

## Left out on purpose (recorded in backlog 3.60)
Issued call sheet; account deletion; resolved post notes and signed
paperwork (insert policies); withdrawn tape/credit requests; the admin
brief-question and option removes (the RPC clears every project's answers);
hub posts (re-insert re-notifies every account); Lounge channels (messages
are other people's, author-only insert).

## Verified
`npm run typecheck`, `npm run lint` (0 errors, 6 warnings none in touched
files), `npm run test` (all pass after two tests mocked the helper), `npm
run build`. Not verified: a browser pass of each Undo against a real
database (a cloud container cannot run the local Supabase stack); the
helper's restore order is pinned by `lib/os/undo-rows.test.ts`.
