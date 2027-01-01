# 2026-12-31: the by-kind search boost, proven in a browser (3.79 / 3.80 E)

The boost was built 2026-12-26 (`boostByPack` in `lib/search/search.ts`, wired in the palette); it had unit tests and no browser proof. Now:

- **`e2e/search-pack-order.spec.ts`** — a Music project (core layer only) with a track (`project_items`, kind `track`) and a location: the database's own order puts the location first (title tie-break), and the palette flips them — the open project's used-layer thing leads. A Short Film project with the same two kinds keeps the database order (both layers are used, so the boost is a no-op). Opened through the real palette on `/`, signed in as the owner.
- Seeded facts that cost a run each, for the next person: project locations must be upper-case (`project_locations_name_check`: `name = upper(btrim(name))`), and the check is only visible if the insert's error is read — an unchecked `.insert()` leaves the test chasing a phantom.

Verified: `e2e/search-pack-order.spec.ts` 2/2 on the local stack against a production build, typecheck and eslint on the spec. No app code changed — the boost already behaves; this pins it in the browser. No migration.
