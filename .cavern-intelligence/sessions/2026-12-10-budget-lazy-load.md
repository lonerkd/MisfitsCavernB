# 2026-12-10 — pitch and hub lazy-loaded; budget ratcheted down, not up

The audit found the performance budget acting as a changelog (pitch and hub
raised repeatedly). Settled by a real build on main `578a9e26`: the budget
lines were pitch 545 / hub 530 kB and the measured first-load JS was
543.7 / 528.2 kB — about 1.5 kB of headroom each. (A mid-audit correction
claiming 518/504 lines was wrong; the file and the build agree on 545/530.)

Lazy-loaded instead of raising again:

- **Pitch** (`app/(suite)/projects/[id]/pitch/page.tsx`): the ScriptOS
  parser (`lib/scriptos/parser`, the heaviest import on the page) was
  shipped up front to feed only the Script tab's scene excerpts. It now
  loads on demand inside the bootstrap, only when the project actually
  has script content.
- **Hub** (`app/(suite)/projects/[id]/page.tsx`): `ProductionManager`
  (tasks, deals, festivals, mentions — the heaviest single piece on the
  page, sitting at the foot below the cavern, panels and department
  windows) loads via `next/dynamic` behind a frosted-glass placeholder in
  its own shape (same heading, `--glass` panel, pulse label).
  `HubIslandControls` loads the same way the Studio page loads its brain
  controls (`ssr: false`; deck furniture, not first paint).

Measured after (same machine, `npm run build` + `npm run budget`):
pitch 543.7 → **530.2 kB**, hub 528.2 → **514.7 kB**. Budget lines
ratcheted down to honest numbers with ~1% headroom: pitch 545 → **536**,
hub 530 → **520**. All 60 pages within budget.

What did not move, and why: the hub's Brief/Phase/Guide panels, department
windows and ProjectCavern are the page's first-paint content — lazy-loading
them would trade bundle weight for visible flashes. Pitch's remaining
weight is its data layer (portfolio/crew/project reads) plus the shared
suite shell (~332 kB base), which every route carries.

Watch: `/lounge` measured 433.3 / 434 kB in the after build — within
budget, but it is the next line with no headroom.
