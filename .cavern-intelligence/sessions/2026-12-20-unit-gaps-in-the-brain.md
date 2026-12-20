# 2026-12-20: unit gaps feed the brain and the Next card (Slice 5); NotesOverview reads project_type

**What:** a project's units (episodes, cuts, guests…) that lack an answer to a question their kind declares are now a brain need, one per kind: "Episodes: 1 of 2 still lack an answer — next: Second needs Status" (`units.answers` rule in `lib/os/rules/needs.ts`, `unitNeeds` in `lib/brain/needs.ts`, the read in `lib/brain/units.ts`, joined in `assemble` from `listItems` + `loadFormats` + the project row's settings). It sits in the brief room (domain `brief`), places on the Studio Overview where the Things panel answers it, and rides the same lanes as every need: the hub's cavern, "Also open" on the Next card, offers, "Why this?" (reads "the things the project keeps and their fields"). It does not light the brief room by itself: only the brief's own read does.

**Also:** `NotesOverview` read `project.type` (unset on real projects) to find the format when it makes a document; it reads `project_type` first now.

**Left:** the facts engine in the format's own unit; unit gaps by role (a lens for who answers which field).

Verified: `tsc`, lint, unit tests (`unitGaps`, the need, `assemble` with the new loaders mocked, everything under `lib/brain`, `lib/os`, `components/studio/tabs`). Looked at in a browser (local stack, production build): an Anime project with two episodes, one with no status, shows 5 needs in the hub's Brief room against 4 for the same project with no episodes.
