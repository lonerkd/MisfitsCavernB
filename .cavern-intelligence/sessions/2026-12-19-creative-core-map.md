# 2026-12-19: the map of a project (creative core F, 3.80)

**Owner ask (2026-12-19):** "let's get started building the whole of it asap, we do it all today, big big batches" on the creative-core plan (`plans/2026-12-19-creative-core.md`). This is workstream F: "The Path drawn as a map: stages as regions, milestones as places, the tools each unlocks as things picked up, 'you are here' from `project_state`; works for phased packs and says nothing for Notes; no streaks or guilt."

## Built

- `components/path/map.ts`: `pathMap(progress, pack?)` lays out the same `ProjectProgress` the phase panel reads (`computeProgress` over the signals from `project_state`), so the map, the phase panel, the Next card and the brain cannot disagree. Regions are the format's stages in the format's words (its skipped phases and milestones already left out by its rules and its companion packs); places are its milestones (done, open, or "not for this project" by the brief, counted nowhere); tools are what each stage opens, picked up or still to pick up, and "early" when the work started first. "You are here" is the first open place of the current stage, else the first one left open behind it, said as "back in Development", never as late.
- **The pack lens.** `MapPack` (`shows(toolKey)`, `word(toolKey)`) filters and renames the tools by the same keys the Studio lists them under (`placeToolKey`: `production:schedule`, `library:boards`, `post:pipeline`, `share`…; the project page, the editor and the portfolio are every project's). It is built for creative core B's `PackShape` (#1246): once B merges, the project page passes `{ shows: (k) => shapeShows(shape, k), word: (k) => shape.words.tools[k] }` with `shape = shapeForProject(formats, type, packs)`, and a music project's map shows no call sheets unless Film is added beside it (decision 3). Until then every tool the stages open is shown, as on the phase panel.
- `components/path/PathMap.tsx` + `map.module.css`: the section on the project page after the Path (`#map`). A road of stage tiles (the current one pinned and open first; a tap opens another), the open stage's places on a line with a marker each and a link to where it is done, and its tools as chips (a link once picked up, dashed until then). On a phone the road stacks. Spacing, icon sizes and outlines come from the tokens (the design and Apple-scale censuses did not grow). A project with no stages (Notes) draws nothing.

## Checked

- `components/path/map.test.ts` (10) and `PathMap.test.tsx` (5): film draws exactly its progress (five regions, every milestone and tool, the phase panel's counts); the pin; a place left behind is not called late; tools picked up and early; a music-like format with a core-only lens has its own stage words and no set tools or film milestones; Film beside it brings them back; Notes draws nothing; nothing speaks of streaks or lateness.
- `npm run typecheck`, `npm run lint` (the changed files), `npm run test` (all green but the design census, which grew on the first draft and was fixed), `npm run build`.

## Not done here

- Wiring B's shape into the page: a two-line follow-up once #1246 merges (above).
- A look in a browser: this container has no browser binary and cannot pull the local Supabase images.
