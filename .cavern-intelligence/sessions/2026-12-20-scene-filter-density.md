# 2026-12-20: scene filter and card density in the editor's Scenes rail

- **What:** `EditorLeftNav` gains a filter row (INT / EXT, Day / Night, with "N of M scenes" and Clear; it composes with the jump box) and a compact/roomy card toggle. Density is a device preference (`mc_scene_density` in localStorage); a rail narrower than 200 px is compact on its own (a ResizeObserver tier).
- **Not built (still in 3.x Caps-layer remainder):** the Caps-deck faces (P/S/Q, needs the CONTROL_KEYS conflict check) and the phone identity sheet; open-state persistence of rail sections.
- **Verified:** `tsc`, `eslint` on the two files, `vitest components/editor` (two new tests). **Not verified:** a browser look at the rail, `npm run build`, the e2e spec. A PR should not merge until the `run-misfits-cavern` look is done.
- **Not touched:** Google slices 3-5 and the places route (main session owns the live places test).

## Same PR, later (2026-12-20): Google slices 3-5, identity faces, rail persistence
- **Google 3-5:** `app/api/google/{contacts,meet,gmail}` through `lib/google/routeKit.ts` (session, per-feature permission, 10 s timeouts); `lib/google/mail.ts` refuses header injection; picker, Meet button and a Send-from-Gmail preview dialog in `components/google/`; wired into Locations (contact) and the call sheet (Meet link into notes, email the sheet). Tests: `lib/google/features.test.ts`.
- **Faces:** `lib/island/faces.ts` + conflict test. **Phone identity sheet** already existed (the old "left" line was stale); its Project and Script sections now collapse and remember it (`usePersistedOpen`).
- **Not verified:** no live Google account run, no browser look, no `npm run build` or e2e. Casting-candidate and vendor contact pickers not wired.
