# Session - 2026-12-28: permissions redesign part 3, script and story (draft, not applied)

Migration `20261228030000_perm_script_story.sql` adds RESTRICTIVE write policies (insert, update, delete) needing `script.write` on scripts, script characters, revisions, metadata, stash, characters, character cards, arcs, relationships, beats and reading fixes. Nothing is dropped: reading, the agent limits and the same-project checks stay. Not applied to staging or production.

Run on the local stack: 29 of 1,598 integration tests fail (19 files). Two kinds:
- Expected, the tests encode the old access: crew who shape the project without a writing craft wrote character cards, arcs, stash, reading fixes, branches and share links (character-cards, slot-sides-arc-moves, stash-triggers, reading-corrections, reading-memory, script-branches, script-share, script-channel, privacy, link-id-columns, character-rename-scripts, place-rename-scripts). Each test moves to the new model: give Jordan a writing craft for the allowed case, keep a non-writer for the refused one.
- A real gap: `characters` is also written by casting (casting-notes, casting-auditions, casting-history, casting-photos-and-audition-days, casting-tape-requests, protected-by-capability) and call sheets (film-graph-calls), so `characters` cannot be `script.write` only. Next: its condition becomes `script.write` or `casting.decide` or `callsheet.issue`, or `characters` leaves this slice.

Left before staging: those two fixes, then the full suite green, then apply to staging and ask the owner before production.
