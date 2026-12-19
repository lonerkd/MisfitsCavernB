# 2026-12-19: feedback and versions on anything (3.80, workstream H)

**Owner asks:** "let's get started building the whole of it asap, we do it all today, big big batches", and "I agree with our picks" (the creative-core plan's suggested answers). Workstream H of `plans/2026-12-19-creative-core.md`: "A board, an item, a track or a cut can be shared for notes and compared version to version, not only the script". Built on D's canvas (`20261219081500`): a board version keeps D's cards, frames and pins; no second card or link model.

## Built

- **Migration `20261219170000_versions_of_anything.sql`**: `item_versions` gains `entity_id` (any `entities` row, same-project key) and `board_id` (same-project key), `script_id` becomes nullable, and a check asks for exactly one; `snapshot_data` keeps the structure. The prepare trigger (still invoker, still the only writer of number and snapshot) takes a thing's label and plain fields (strings, numbers, booleans, lists of them; never ids, stamps, people, storage paths or positions; a project item's own fields as its depth; a library item's file unless hidden) or a board's cards, frames, pins and library items (no person cards, as the share link). A deliverable's entity versions its script. The read policy now also needs the subject to be readable. The guard freezes the new columns. Undo of a deleted draft keeps the new subjects (`internal.deleted_draft_versions` gains them). `get_review` says what each version is of (`subject`, `subject_id`) and carries `snapshot_data`. `internal.is_shared_media_object` also signs a file a live review link shows (a cut sent as a version, a picture on a board sent as a version).
- `lib/review/compare.ts` (pure): reads a kept snapshot, names fields, and says in plain words what changed between two versions of the same thing (fields), board (cards added, taken off, moved, resized, rewritten, framed, pinned; frames) or script (scenes and words, through `compareScripts`).
- `lib/review/versions.ts`: `VersionSubject`, `subjectOf`, `subjectKey`, `versionInsert`; `saveVersion` takes any subject; the approval blocker ignores non-script versions, as the database gate does.
- Share › Review (`ReviewPanel`): one picker for scripts, boards, cuts (their file) and every thing by kind; each version shows *What changed since version N* and *What this version holds*.
- The client's page (`/review/<token>`): a thing's fields and its file (video, audio, image), a board's cards by frame with pinned notes, and *What changed since version N* when the link holds the one before.
- The board has *Save a version* (`BoardsPanel`).
- `e2e/review-audiences.spec.ts` also drives a link with a track (two versions) and a board: each in its own shape, and *What changed since version 1*.
- `performance-budget.json`: `/editor` 612 → 615. `main` went red at `516d663` (the pack-shaped core, #1246) with `/editor` at 612.1 over 612; the same 3 kB of headroom the 2026-12-16 drift rule gives, so `main` and the open pull requests can go green.
- The press kit's creator heading is "Created by", not "Filmmaker" (`lib/credits/core.ts`; the words guard loses that file).

## Verified

Typecheck, lint (no new warnings: 8 before and after), the unit tests (`lib/review/compare.test.ts`, the credits and words guards, DeliverablesPanel). This container cannot pull the local Supabase images, so the migration was dry-run on staging inside one transaction that was rolled back: as Sam, Jordan and Riley (personas made in the transaction) the track, board and cut versions were taken with the expected snapshots, Jordan as a viewer did not see the private board's versions and could not take one, Riley saw none and could take none, a guest read all four through `get_review`, the cut's file was signable and another file was not, a draft came back with its number, and a version with no subject was refused. The same run gave the `schema.fingerprint` lines (function hashes as the database computes them), and `database.types.ts` was written by hand in the generator's order. CI's `database` job runs the persona test `tests/integration/versions-anything.test.ts`. Not verified on a real screen: the Review panel and the review page (no signed-in browser here).

## Decided

- Approval gates stay on scripts: a board or a thing's version neither passes nor blocks one. Gates for a pack's own kinds are in `backlog-detail.md` 3.80.
- A cut is reviewed through its file in the Library (a cut is a `post_cuts` row with a `media_id`), not by making cuts an entity kind, which would touch `entity_sync` and let a custom kind called `cut` pass for one.
- A version of a board leaves person cards out, so a review link names no one.
