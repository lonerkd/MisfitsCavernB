# Run C part 3 — Characters is its own thing (2026-12-11)

Owner, from the phone photo of the Story tab: "Characters should be its own
thing like world n scenes." The character bible (77 on his series) was buried
below the beat board inside Story; now it is a peer section.

## What changed

- **Address**: `?tab=story&section=characters` (`StudioSection` gains
  `characters`; `resolveStudioAddress` lets it win beside a story/world view,
  drops it on other tabs). Story sub-nav order: Story · **Characters** ·
  Scenes · Breakdown · World (`StoryTab`, TabStrip).
- **Moved, not duplicated**: `CharacterBible` renders only in Characters
  (lazy chunk like its peers). The Story landing keeps a whole-card door to
  it; no second copy of the list.
- **Map**: Characters cell in the Write column between Story and Scenes
  (`lib/island/places.ts`), aliases "character bible cast people who",
  adjacency story/characters/scenes/cast/world, `currentPlaceId` lights it.
  Caps+W type-to-filter finds it by "bible".
- **Switching registries**: split surfaces gain Characters; suite search
  character hits now open `section=characters&card=<id>` (the tool that lists
  them) instead of Cast.
- **Long list**: the bible gains a jump filter (name/full name/age/arc/
  description, "n of 77", clear) once the cast passes 8; compare/insights
  still read the whole cast. No sticky header: the Studio's sticky head has
  no shared height token to stick under, and Run C1's long-list primitive is
  being built in parallel — this stays a plain filter until it lands.
- **Phone sub-nav**: TabStrip scroll-snaps and keeps the open tab in view
  (deep link to Characters never lands with its tab off-screen).
- **Back/forward**: Studio moves the person makes now `pushState` (address
  rewrites still `replaceState`), so back/forward walk Studio places —
  `useLocationSearch` already re-reads on popstate.
- e2e: `character-insights` opens the Characters section; `studio-ia` pins
  the section, the Story door, and back returning to Characters.
- Docs: `studio-and-preproduction.md`, backlog 3.69, bible inventory.

## Verified

- `npm ci` clean. Targeted vitest (places, studio-tabs, search, split):
  79 passed. Full `npm run typecheck` green (two OOM kills first under
  parallel-agent load; third run passed).
- Full `npm run lint`: 0 errors (6 pre-existing warnings, none in touched
  files); no suppressions added, census shrank (offScaleIcons 478 → 477).
- Full vitest: 5121 passed, 6 failed on first run — all mine (TabStrip
  scrollIntoView under jsdom ×4 incl. AdminShell, design census and
  primitive-adoption growth from raw controls). Fixed with the SearchField
  and Card primitives and a jsdom guard; the 8 affected/targeted files then
  pass (91 tests). The full suite was not re-run after the fix.
- `npm run build` green. `npm run sync-intel` and `npm run bible` run.

## Not verified / feel-checks for the owner

- No browser look (parent integrates C1/C2/C3 sequentially and previews):
  Characters tab position/order, the Story door, jump filter feel at 77,
  phone sub-nav scroll/snap with five sections, Map cell placement.
- e2e specs updated but not run here (local stack); run `studio-ia` +
  `character-insights` at integration.
- Search character hits moving from Cast to Characters is a judgment call:
  the card still opens over it; revert that one line if casting context was
  the point.
