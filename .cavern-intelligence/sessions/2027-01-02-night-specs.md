# 2027-01-02: the rest of the night check's failures

Follows `2027-01-02-night-check-also-open.md`. On a database reset from current main and a fresh build:

- **board-editors:** not a defect. My local database had been reset before #2017's migration landed, so `mood_board_editors` did not exist. It passes on a current database.
- **crew-craft: a real defect, fixed.** A crew card keeps a transform after the hover shift (framer-motion `whileHover`), which makes it its own layer; the Find a tool box that follows painted over the craft list opened inside the card, so "Production accountant" could not be clicked. The card is now `position: relative` and rises above later controls while it is hovered or holds focus (`components/studio/CrewBoards.tsx`).
- **Spec drift, updated without weakening:** pitch-deck (the deck has five slides since #1943: 1/5, 3/5, 5/5), call-sheets and call-sheet-safety (a labelled region now also matches `getByLabel`, so the fields are found as textboxes), notes (the island's activity line repeats the note text: exact match), community (Pin and Mute buttons share the channel name: exact name), your-workflow (my change in #2049 to this spec was wrong: the button it clicks is the workflow step's, not "Also open"; restored).
- **The five tests that did not run** were the later tests of serial describes (continuity, daylight) after their first test failed on the axe violation. They ran and passed once that was fixed.
- **island-tool-map:** fails at the Map's "previous place" (the Schedule cell is not selected after visiting Money). It is the island's code; sent to that lane.
- **phone-dialogs:** left to the Studio guidance thread.
