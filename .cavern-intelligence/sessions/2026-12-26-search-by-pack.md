# Session - 2026-12-26: search follows the pack (BACKLOG 3.80 E)

The palette's results for the open project now put what its pack uses first: a song or a blog has no scenes or call sheets, so scene, character, script, location, job, task, paperwork and cut-note hits follow the rest of that project's results. `boostByPack` in `lib/search/search.ts` is a stable reorder of only the open project's slots, in the client, so no migration: results from other projects and outside any project keep their place, and film (every layer) changes nothing. Wired in `CommandPalette` from `shapeForProject(...).layers`.

**Verified:** typecheck, lint on the touched files, `lib/search` unit tests (reorder, whole pack, no project, nothing unused). **Not looked at in a browser with a non-film project:** the order is pure and tested; the palette only passes it through.
