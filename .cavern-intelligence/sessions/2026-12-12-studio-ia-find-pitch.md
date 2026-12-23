# 2026-12-12 — Studio IA slices b and d: Library § Find, paste to keep, the pitch board in Library § Pitch

BACKLOG 3.66 (owner, 2026-12-10: "Spec it, then build it"). Slices (b) and (d) in one PR; (c) is retired by 3.69 (tool controls stay out of the island). No migration.

## What changed

- **Library § Find** (`?section=find`, `LibrarySection` and `StudioSection` gain `find`; notes projects have it too). The Find pop-up (`FindReferences`, a `Modal`) is now an inline section panel with its own address, so a pocket resume and a deep link land on it (`lib/pocket/places.ts` labels it "Find references"). Images (Openverse) and films (Wikidata) keep separate queries and results. A film's **stills** are a step of their own: "Stills" on a film result searches `"<title> <year> film still"`, says which film it is showing, keeps the film too on request, and saves each still on the film's board (default `Film references`) with `Still from <Title (Year)>` above the credit (`stillsQuery`, `stillNotes`, `filmLabel` in `lib/references/films.ts`, unit-tested). Raw controls in the file: 8 → 0 (Button, Input, Select, SegmentedControl).
- **Paste to keep** (`lib/studio/paste.ts`, unit-tested): on References, with no item open, a paste that is not aimed at a field, an editable or a dialog keeps a pasted image (through the uploader, like a dropped file) or a single http(s) link (`captureLink`, lifted out of `AddLinkForm`: a video comes in under its real title; a Pinterest board opens the link form prefilled, since it adds many pins). Toasts say what was kept or why not.
- **The pitch board editor moved into Library § Pitch** (`components/studio/pitch/PitchBoard.tsx` + CSS module, loaded on demand under the deck). It reads the project and person from `useStudio()` instead of re-fetching them. Behaviour kept: material by kind (images, scenes, budget, crew, script excerpts, own text or link), click or drag to add, drag to reorder, edit cover and text blocks, remove with Undo, Publish a link / Copy link / Preview, the public note. Changed on purpose:
  - **Nothing is created on open.** The old page made a portfolio row for anyone who opened it (crew included). Now an empty state explains the board and a **Start the pitch board** button makes it, with its cover block.
  - The public note says whether the board is published yet.
  - Move up / Move down buttons on each block, so reordering does not need a mouse drag; every control is a primitive and named (`Move <block> up`, `Edit <block>`, `Remove <block>`).
  - A failed text save or reorder rolls back instead of leaving the screen out of step with the database; a media link must start with http(s).
  - No hex alpha concatenation on the accent: `--board-accent` with `color-mix`; the grid stacks under 760 px.
- `/projects/[id]/pitch` is a real redirect in `proxy.ts` to `/studio?project=<id>&tab=library&section=pitch` (`lib/os/legacy-routes.ts`, tested; params the new address owns never leak). The page file is deleted, with its `performance-budget.json`, `eslint-suppressions.json` and primitive-adoption rows and its two bible screenshots. The hub's Portfolio panel links to the section.
- Specs updated: `e2e/studio-ia.spec.ts` (board heading on § Pitch, the old address redirects, § Find has its search), `e2e/project-manager.spec.ts` (Start the board, then it is reused), `e2e/accessibility.spec.ts` and `scripts/bible-shots.mjs` drop the old route.
- `lib/os/apple-scale.test.ts`: the dvh floor goes 137 → 133 because the deleted page held four `100dvh`; no `vh` was added.
- Docs: `bible/05-studio.md`, `bible/03-home-today-projects.md`, `routing-and-surface.md`, `studio-and-preproduction.md`, 3.66 in `backlog-detail.md`; census files shrink only (design census, primitive adoption).

## Verified

`npm run typecheck`, `npm run lint`, `npm run test` and `npm run build` (results in the PR's Verified line). New unit tests: paste reading, film stills helpers, the pitch redirect, Find as a section, pocket labels.

## Not verified

- No browser pass: the cloud container cannot run the local Supabase stack, so the Find section, paste, and the embedded board were not looked at on a screen, and the three e2e specs above were edited but not run.
- Drag and drop between the material list and the deck in the Studio's layout, and the stacked layout on a phone.

## Review fixes (before merge)

A code review of the branch found that Find, now a section, remounted the Library tab (the Studio keys each tool by section), which dropped the References board filter and the upload queue. Fixed: `components/studio/media/libraryMemory.ts` remembers the board per project, so Find keeps to it and References shows it again on the way back; `useUploader` keeps its queue in a module store when given a name (`'library'`), so an upload still running when Find opens keeps its place and a failure keeps its Retry. Also: a pasted Pinterest board offers its pins at once; a paste while the Add link or Note form is open is left to the form; "Back to films" clears the stills; an existing pitch board with no blocks gets its cover back (as the old page did); block positions follow the order on screen, so an undone remove lands where it was.

Left (backlog 3.66): a notes project (`phased === false`) hides Library › Pitch, so its EDIT BOARD link and the old address land on References; `lib/island/routes.ts` still names `/projects/<id>/pitch` (dead behind the redirect; its tests pin it).
