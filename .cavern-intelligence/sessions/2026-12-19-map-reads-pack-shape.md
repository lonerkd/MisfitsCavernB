# 2026-12-19: the map reads each project's pack shape (creative core F, 3.80)

**Owner ask (2026-12-19):** build the creative core in big batches; workstream F's map must respect each project's pack.

**Built:** `packLens(shape)` in `components/path/map.ts` turns creative core B's `PackShape` into the map's lens, and the project page passes it `shapeForProject(formats, type, packs)`, the same shape the Studio uses. A pack without the production layer (Podcast, Video Game, Notes-like formats) sees no schedule, On set, breakdown or crew tools on its map, its renamed tools in its own words ("Drafts"); a Film companion brings the set tools back; film's own shape shows every tool, as before.

**Checked:** `components/path/map.test.ts` gains three tests on real B shapes (`toPackShape`, `composeShape`, `FULL_SHAPE`); `npm run typecheck`, lint on the changed files, the full unit suite (pre-push), `npm run build` and `npm run budget`.

**Not done:** the browser look (this container has no browser binary and cannot pull the local Supabase images).
