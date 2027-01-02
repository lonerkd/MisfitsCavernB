# 2027-01-02 — a plain map of the places (4.11)

Section 4 range 4.10 and up, read fresh from main with the open PRs checked (#1996 to #2008): 4.10, 4.13 and 4.15 are closed in the code, 4.9 and 4.1 belong to other lanes, 4.12 is built (its "left" note was stale: script history is wired, `sessions/2027-01-01-script-history-editor.md`; the entry is corrected here). 4.11's "map view" was the one buildable piece.

Locations gains a "Map · N of M places placed" fold (collapsed by default) when two or more places have coordinates: pins laid out to scale on one canvas (`lib/film/locationMap.ts`: a degree of longitude shortened by the middle latitude), a scale bar of a round distance, a "Measure from" choice, a legend with the straight-line distance from it (each row opens its place), and the places still to place named. No map service and no location leaves the page; no migration.

Left: street or satellite tiles need an outside tile service (owner's call); the shareable world database needs a migration and a public definer function (owner's call).

Found, not mine: `e2e/world-locations.spec.ts` "appearances with a jump…" fails at the unlisted-places step on plain `main` too (a record for FERRY TERMINAL exists where the spec expects none); reported to the coordinator.

Verified: typecheck, eslint and unit tests (`lib/film`, `components/studio/production`, 489 passed); `e2e/locations-map.spec.ts` (passed) on a production build against the local stack; looked at the map at 1280 and 390 px.
