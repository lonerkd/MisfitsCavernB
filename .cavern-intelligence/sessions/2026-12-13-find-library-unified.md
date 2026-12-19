# 2026-12-13 — Find and Library, one surface

Lane C, part 1: the unified Find+Library the owner approved, on top of the
script-as-search-brief (#1191/#1193/#1195).

## Shipped in this PR
- **One panel, both places** (`components/studio/media/FromYourScript.tsx`,
  extracted from `FindReferences`): the "From your script" scene brief —
  scene picker, mood/place/time/people, the five searches with their exact
  derived words — now leads References as well as Find. A search chosen on
  References routes into Find and runs there once (`initialSearch`); Music
  still goes to Sound with the query in the address. Dialogue and character
  names never leave the page: searches carry derived words only, shown on
  each button, and the panel says so in the same words in both places.
- **One language**: References is what is kept, Find is where more is
  found. Every keep button says Keep / Keeping… / In library (images said
  Add before); the paste toast says "Kept in References"; empty and
  no-match states point at Find and at the panel above them; when a board
  filter is on, Find names the board it is keeping to.
- E2E `studio-ia` asserts References leads with the same panel.

## Verification
Unit: FindReferences brief panel, Films keep-with-source, Stills words
(no character name), a References-chosen scene search running once in
Find. Typecheck, lint, tests, build, sync-intel and bible locally; CI
runs the full gate. Not verified: the owner's eye on the unified surface
and live Archive/YouTube/Spotify answers from production.
