# Session - 2027-01-02: a place's mood boards on Locations (BACKLOG 4.11)

Each place on the Locations screen now shows its mood boards and a Start a board button. A board is a Location-type board (its three note cards) tied to the place by id: `mood_boards.origin_entity_id` holds the place's own id (a place and its `entities` twin share it), so renaming the place keeps the board, and the board's own access (open, view, private) decides who sees it, enforced by row security. No migration, and the shared board components are untouched (the code is `lib/supabase/place-boards.ts` and `PlaceBoards.tsx`).

**Verified:** typecheck; eslint; `PlaceBoards.test.tsx` (3); `tests/integration/place-boards.test.ts` (4: Sam starts one, it survives a rename, a viewer sees an open board and not a private one, Riley sees nothing and cannot start one); `e2e/place-boards.spec.ts` against the local stack and a production build at 1400 and 390 px (start a board, it opens in Mood boards, rename the place, the board is still listed); the section looked at on the phone.
A place's board buttons carry words only (no icons), so the design census's icon count holds.
