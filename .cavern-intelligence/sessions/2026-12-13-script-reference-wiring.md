# 2026-12-13 — Script-driven reference search, wired

Lane 2 (SOUND+SEARCH), part 3: the brief engine (part 2) put to work.

## Shipped in this PR
- **Find starts from the script** (`FindReferences`): a "From your
  script" panel reads the project's latest script, names the whole
  script's top mood, recurring place and people, and offers a scene
  picker (heading + mood). The scene in view shows its mood, place,
  time and characters, and five searches — Music (into Sound with the
  query in the address, `&q=`), Stills, Clips, Films, Music videos —
  each button carrying its exact derived words. `&scene=<n>` opens on
  that scene; the editor's scene references panel links there.
- **Clips & videos mode** in Find: manual search by kind as well as
  from the brief, results with thumbnails, maker, year and source,
  Keep (lands in References with source notes; films on the film
  board) and Watch. The provider that answered is named.
- **Sound searches by scene**: a scene picker over the same brief in
  Find (music), the linked `&q=` search runs once connected and is
  never overwritten by the script fill, and "Refresh from the script"
  now uses the brief's whole-script music query instead of every
  keyword in the script joined into one string. The scenes timeline's
  Find-music (card, detail and the T key) searches the scene's brief
  query — mood, place, time, people — not the mood alone.
- Library § Find header says the script-first deal.

## Verification
Unit: FindReferences brief panel, Films keep-with-source, Stills words
(no character name), SoundRoom `&q=` runs once connected, timeline T
query. E2E studio-ia asserts the brief panel leads Find. Targeted
lint, sync-intel and bible locally; CI runs the full gate. Not
verified: live Archive/YouTube/Spotify answers from production and
the owner's eye on the panel.
