# Bundle attribution and tool-switch timing (measurement only)

**Pinned commit:** `a66d6e3c` (main), webpack build (`npm run build`), local Supabase stack, 2027-01-02. No behaviour or visual change.

## What was added (all opt-in, none in the default build or CI)
- `BUNDLE_STATS=1 npm run build` makes `next.config.js` write `.next/bundle-stats.json` (module sizes per client chunk; no new dependency).
- `node scripts/bundle-attribution.mjs [--route /editor] [--top 10] [--json]` takes each route's first-load chunks (same set as `npm run budget`), gzips them, splits each chunk's gzipped bytes across its modules by source size, and groups by package or folder. The route total is exact and matches `npm run budget` (for example /editor 673 kB, /studio 513.2 kB); the split between contributors is an estimate.
- `node scripts/tool-switch-timing.mjs [--runs 7] [--cpu 4] [--width 393]` seeds a QA user and project on the local stack, opens Studio at 393 px with 4x CPU throttle, and clicks every Prep/Shoot tool tab in turn. A switch is timed from the click to 150 ms of quiet (no DOM change, no long task). Reports p50, p95, min, max and main-thread blocking per tool. It cleans up its user and project.

## Attribution (gzipped first load, top 10, clean build)
```
/editor  673 kB gz first load (0 kB not mapped)
   1.  134.1 kB  next
   2.   82.7 kB  components/editor
   3.   55.3 kB  lib/os
   4.   53.2 kB  lib/scriptos
   5.   31.9 kB  motion-dom
   6.   27.5 kB  lib/studio
   7.     26 kB  @supabase/auth-js
   8.   22.3 kB  components/ui
   9.     19 kB  lib/supabase
  10.   18.1 kB  yjs

/studio  513.2 kB gz first load (0 kB not mapped)
   1.  134.1 kB  next
   2.   55.5 kB  lib/os
   3.   31.9 kB  motion-dom
   4.   26.4 kB  lib/studio
   5.   26.3 kB  lib/scriptos
   6.     26 kB  @supabase/auth-js
   7.   20.4 kB  components/ui
   8.   15.7 kB  lib/supabase
   9.   15.2 kB  framer-motion
  10.    8.8 kB  @supabase/storage-js


/projects/[id]  600.5 kB gz first load (0 kB not mapped)
   1.  134.1 kB  next
   2.     62 kB  lib/os
   3.   31.9 kB  motion-dom
   4.   28.4 kB  lib/studio
   5.   26.1 kB  components/ui
   6.     26 kB  @supabase/auth-js
   7.   25.1 kB  lib/supabase
   8.   24.9 kB  lib/scriptos
   9.   20.5 kB  lib/guides
  10.   15.2 kB  framer-motion
```
Reproduce: `rm -rf .next && BUNDLE_STATS=1 npm run build && node scripts/bundle-attribution.mjs`. Two builds gave the same numbers.

## Tool-switch timing (393 px, 4x CPU, 7 runs after a warm-up, empty project)
tool switch to settled, 393px, 4x CPU, 7 runs each (ms)
tool            p50    p95    min    max  block p50
Breakdown       266   1143    199   1143         85
Readiness       540    699    244    699        103
Continuity      648    713    474    713        104
Shot list       511    585    465    585         60
Schedule        554    575    450    575         48
Day out of days    553    642    428    642         59
Locations       540    649    489    649         61
Location scouts    575    752    245    752         83
Permits         503    608    218    608         68
Cast            659    761    474    761         79
Crew            697    753    644    753         67
Rehearsals      574    889    506    889        106
Props           664    758    213    758         73
Costumes        457    703    203    703        109
Makeup / hair    645    680    586    680        100
Extras          638    707    571    707         95
Gear            482    642    206    642         97

Read it with these limits: the project is seeded with no scenes, so this is the cost of the screens themselves, not of a big project (the 184-scene project is the next measurement). Each figure includes the 150 ms quiet window, so subtract about 150 ms for the time to a settled screen. With 7 runs p95 is the slowest run. The wide spread in several tools (min about 200 ms, p50 about 550 ms) is a tool's first mount in a round against a later one; the single 1143 ms Breakdown maximum is its first lazy chunk after the warm-up round. The harness runs rounds in the same order, so it cannot separate cold from warm: the next step is to time first visit and repeat visit apart. Run on a 4-core container, not a phone: treat it as relative, not as what a person feels.

## Ranked fixes (nothing built; each needs a prototype that re-measures before it merges)
1. **framer-motion on every route: about 47 kB gz (`motion-dom` 31.9 + `framer-motion` 15.2) on /studio and /projects/[id].** 51 files import it and none uses `LazyMotion`. Moving plain `motion.*` to `m.*` under one `LazyMotion` with `domAnimation` should cut a share of it. Expected saving: up to about 20 kB (unmeasured, the drag and layout uses need `domMax`). Risk: medium, touches many files and animation behaviour. Owners to ask first: every lane that edits those components.
2. **`lib/scriptos` in the Studio first load: 26 kB gz** (`StudioContext.tsx` imports the parser, scene numbering and reading helpers for every view). It is the scene index, so it cannot simply go; a split of the parts only Characters, Pitch and Consistency use (`character-checks`, `suite-priors`) would be the safe part. Expected saving: a few kB. Risk: low to medium.
3. **`lib/os` 55 kB gz on /studio, 62-64 kB on /projects/[id]** and `lib/guides` 20.5 kB on the project page: check what is eager. Guides are read only when the Guide opens. Expected saving: up to about 20 kB on /projects/[id]. Risk: low.
4. **`@supabase/auth-js` 26 kB gz on every route** is the SDK; the only lever is the client construction (one client, no second import path). Expected saving: unknown until the import sites are counted. Risk: auth, so it waits for Peter.
5. **/editor: `components/editor` 83 kB and `lib/scriptos` 53 kB** are the product; a lazy Compare/Analytics panel is the candidate. Expected saving: unknown. Risk: medium, and the editor lanes own it.

## Blocked or for the owner
- Nothing blocked. The timing figures on a 184-scene project and on a real phone are not measured. Fixes in Studio tools, Casting, Schedule and the editor belong to the lanes that own those slices (3.95): ask them before building.
