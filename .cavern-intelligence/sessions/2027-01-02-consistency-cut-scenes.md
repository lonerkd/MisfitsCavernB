# 2027-01-02 — the cut-scene consistency check reads the omitted scenes

Looked at #2014 in a browser (Write › Characters, 1280 and 390 px, a seeded project). "Story days that run backwards" shows and reads well on both. "A cut scene still on the schedule" never showed: the Studio's live scenes leave omitted scenes out (`listScenes` default), so the check was fed none of them. `ProjectConsistency` now reads the live and the omitted scenes together (and waits until both have loaded). The component test now feeds the cut scene through `omittedScenes`, as the app does. No migration.

Also: the `e2e/world-locations.spec.ts` red I reported earlier was a stale local schema (the local database lacked 20270101 migrations); it passes after `npm run db:reset`, so it is not a defect on `main`.
