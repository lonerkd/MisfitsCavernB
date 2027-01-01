# 2027-01-01: project hub `concepts` renamed to `media` (deep review #1911 P3)

`getProjectOverview` returned the shared state read's `media` count as `concepts`, and the hub counts carried that name to the page (`counts.concepts`, `AssetPreview concepts`). Renamed to `media` end to end (`ProjectOverview.media`, `ProjectHubCounts.media`, `AssetPreview media`); the Studio stat still reads "References". Platform-stats `concepts` (a different aggregate in `components/home/useHomeData.ts`) and pitch-deck `concepts` images are untouched. The scene count keeps coming from the shared state read (`signals.scenes`), already pinned by `project-hub.test.ts`.

Verified: `npm run test -- lib/supabase/project-hub.test.ts` (23 passed) and `npm run typecheck`.
