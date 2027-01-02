# Session - 2027-01-02: the lib/os split on /studio, measured (3.76)

Measured with `scripts/bundle-attribution.mjs` on a fresh main build: `/studio` 495 kB gz first load (ceiling 544), `lib/os` 55.5 kB of it. Per module (gz estimate): `rules/milestones` 6.2, `kinds` 3.9, `finish` 3.7, `rules/check` 3.7, `progress` 3.5, `PillContext` 3.2, `lifecycle` 2.9, `SpotifyContext` 2.7 (not reachable from the page), `studio-sections` 2.4.

An import-graph walk from `app/(suite)/studio/page.tsx` (static imports only) shows why little can move: the page computes progress on first paint (`useProjectProgress`, `toolState`), which needs `progress`, `rules/milestones` and `finish`; `StudioContext` reaches `rules/live` and `rules/check` through `lib/supabase/progress` and `lib/os/facts`. Cutting the page's `lifecycle` import and `LockedTool`'s `phase-needs` import would save about 3 kB, at the price of the rail's stage label arriving late. Not done; no code changed.

**Verified:** build with `BUNDLE_STATS=1`, attribution and a reachability walk; docs only.
