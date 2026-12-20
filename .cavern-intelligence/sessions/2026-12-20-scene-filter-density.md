# 2026-12-20: scene filter and card density in the editor's Scenes rail

- **What:** `EditorLeftNav` gains a filter row (INT / EXT, Day / Night, with "N of M scenes" and Clear; it composes with the jump box) and a compact/roomy card toggle. Density is a device preference (`mc_scene_density` in localStorage); a rail narrower than 200 px is compact on its own (a ResizeObserver tier).
- **Not built (still in 3.x Caps-layer remainder):** the Caps-deck faces (P/S/Q, needs the CONTROL_KEYS conflict check) and the phone identity sheet; open-state persistence of rail sections.
- **Verified:** `tsc`, `eslint` on the two files, `vitest components/editor` (two new tests). **Not verified:** a browser look at the rail, `npm run build`, the e2e spec. A PR should not merge until the `run-misfits-cavern` look is done.
- **Not touched:** Google slices 3-5 and the places route (main session owns the live places test).
