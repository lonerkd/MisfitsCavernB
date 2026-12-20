# 2026-12-20: scene filter and card density in the editor's Scenes rail

- **What:** `EditorLeftNav` gains a filter row (INT / EXT, Day / Night, with "N of M scenes" and Clear; it composes with the jump box) and a compact/roomy card toggle. Density is a device preference (`mc_scene_density` in localStorage); a rail narrower than 200 px is compact on its own (a ResizeObserver tier).
- **Not built (still in 3.x Caps-layer remainder):** the Caps-deck faces (P/S/Q, needs the CONTROL_KEYS conflict check) and the phone identity sheet; open-state persistence of rail sections.
- **Verified:** `tsc`, `eslint` on the two files, `vitest components/editor` (two new tests). **Not verified:** a browser look at the rail, `npm run build`, the e2e spec. A PR should not merge until the `run-misfits-cavern` look is done.
- **Not touched:** Google slices 3-5 and the places route (main session owns the live places test).

## Same PR, later (2026-12-20): Google slices 3-5, identity faces, rail persistence
- **Google 3-5:** `app/api/google/{contacts,meet,gmail}` through `lib/google/routeKit.ts` (session, per-feature permission, 10 s timeouts); `lib/google/mail.ts` refuses header injection; picker, Meet button and a Send-from-Gmail preview dialog in `components/google/`; wired into Locations (contact) and the call sheet (Meet link into notes, email the sheet). Tests: `lib/google/features.test.ts`.
- **Faces:** `lib/island/faces.ts` + conflict test. **Phone identity sheet** already existed (the old "left" line was stale); its Project and Script sections now collapse and remember it (`usePersistedOpen`).
- **Not verified:** no live Google account run, no browser look, no `npm run build` or e2e. Casting-candidate and vendor contact pickers not wired.

## Verification (2026-12-20, local stack, production build, Chromium)
- New `e2e/scene-rail-filter.spec.ts` (3 tests) passes: desktop filter + compact density surviving a reload; phone (390x844) identity sheet keeping Project closed across a reload; picking a Google contact fills a location's contact (Google's answer is supplied by the test, so no account is needed). Screenshots read by eye: desktop rail, phone sheet open and closed, Locations picker.
- Existing specs: `island-caps-layer` 5 of 6 on the first run, the sixth (Shift+Q-P cheat sheet) passed on a rerun (flake); `call-sheet-safety`, `editor-keyboard-reorder` pass. `call-sheets.spec.ts` ("Issued v1" never appears) fails identically on a build of `origin/main`, so it is not this change (e2e-red #1091 territory).
- Pickers also on casting candidates (name, email into the note) and new vendors (Money). Not seen live: a real Google grant (owner-only), the candidate and vendor pickers in a browser (typecheck and shared component only).

## Final run (2026-12-20, rebased on main `db4578a`)
`typecheck`, `lint` (0 errors), `npm run test` (6131 passed), `npm run build` pass; local stack, production build: `scene-rail-filter` 3/3, `island-caps-layer` 6/6 (alone; two failures when run in parallel with other specs, a shared-account flake), `call-sheet-safety`, `editor-keyboard-reorder`, `accessibility`, `google-settings`, `casting-candidates` (passes alone; failed once inside a combined run), `page-errors` pass. Screenshots read: desktop rail with filter and cards, Locations "From Google contacts". Not verified: a real Google grant (owner-only).
