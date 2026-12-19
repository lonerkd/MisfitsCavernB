# 2026-12-19: the canvas and tangents (3.80, workstream D)

**Owner asks:** "the cavern needs to BE the peak… the creative space for any and all creative to go to work on any part and all the hardest of a creative project of any kind", then "let's get started building the whole of it asap, we do it all today, big big batches". Workstream D of `plans/2026-12-19-creative-core.md`, built on the plan's suggested answers to decision 4 (the canvas grows mood boards, no second tool) and decision 5 (branches stay inside one project).

## Built

- **Migration `20261219081500_board_canvas_and_tangents.sql`**: a card holds exactly one of a library item, a note, a thing of the project (`entity_id`, any `entities` row) or a person (`person_id`); a thing or a person once per board; `mood_board_groups` (frames, the board's access, Live, moderation guard); a card's frame is one of its own board's (`(group_id, board_id)` key, `SET NULL (group_id)`); `mood_boards.parent_board_id`, `origin_entity_id`, `folded_at` (same-project composite keys); `get_shared_board` adds a thing card's kind and label and the frames, and leaves person cards out.
- **Lines are links.** Drawing a line writes a row in `links`; any link whose two ends are on the board is drawn, so what is attached in the card, by a mention or on another board shows here too.
- `lib/studio/canvas.ts` (pure: lines, frames, placing, branch seed, the trail, fold plan), `lib/studio/canvas-api.ts` (`createCanvasApi(db)`, so persona tests use it), `lib/studio/canvas-nav.ts` (`?board=`).
- UI: `BoardsPanel` (Add from project, Add a person, Link two cards, frames, Branch from here, the trail, Fold back in, Reopen, the selected card's links with remove), `CanvasLayers.tsx` (frames and lines), `components/boards/ThingCard.tsx` (the face of a thing or a person, with an `actions` slot), the open card's header gains Branch from here (`components/film/EntityCard.tsx`, a `data-card-actions` row where G's "Stuck?" can sit), the shared page draws thing cards and frames.

## Verified

Typecheck, lint, the unit tests (`lib/studio/canvas.test.ts`, 17 cases), the build and the page budget ran here. This container cannot pull the local Supabase images, so `schema.fingerprint` and `database.types.ts` were written by hand to what the migration builds (the function hash computed the way `fingerprint.sql` does, checked against the previous body's hash); CI's `database` job passed on the first head (drift, types, and the persona test `tests/integration/board-canvas.test.ts`: owner, crew, outsider, the link as anon). `e2e/board-canvas.spec.ts` drives the whole loop (place, link, frame, branch, fold) and runs in the scheduled e2e job. The first head put `/studio` 1.4 kB over its budget: the Mood boards section now loads when it opens (`LibraryTab`, like Pitch and Sound) and the open card loads the canvas code only on Branch from here, which leaves `/studio` lighter than `main`. A look at the canvas waits for the migration on staging.

## Decided

- A branch keeps its board's access, so a private board's branch stays private.
- Fold back in copies only what the parent lacks (same thing, person, library item, or note with the same words), and the branch stays, marked folded, so nothing is lost.
- People cards are not linked: people are not entities. A note card cannot be linked yet either. Both are in `backlog-detail.md` 3.80.
