# 2026-12-12 — One Path: the Brief and the Guide as one panel (3.57)

Owner Dec 12: "get working now, work w what u have". BACKLOG 3.57's next
step: the Brief and the Guide as one Path on the project page, the shoot
day leading it, and ticks that refresh when someone else ticks.

## Shipped
- **One Path panel** (`components/path/PathPanel.tsx`, `id="guide"`): the
  project page's separate Next card, Brief panel and Guide panel are now one
  panel. It leads with the one thing to do now (the Next card, `bare`), then
  two toggles: "The whole path" (the guide map, `GuidePanel embedded`) and
  "Shaping this project · X of Y answered · N to look at" (the brief,
  `BriefPanel embedded`). When the guide is not set up, put away or turned
  off, its own part shows unfolded, and it stays open as it turns into the
  map. `#guide` opens the map and `#brief` the brief, so every link that
  lands on either still arrives. Since #1141 the one next press and the phase panel sit above the Path, and the Path holds the Next card below them.
- **The shoot day leads the Path** (`components/path/TodayOnSet.tsx`): when a
  call sheet is dated today, the Path's first line is that day's own next step
  (call sheet sent and acknowledged, call, scenes shot, wrap, hours, offloads)
  with a link to the place it is done. The day logic is the On set path's,
  now one hook (`components/studio/production/useDayPath.ts`) that the On set
  view and the Path both read.
- **Shared ticks refresh** (`lib/guides/index.ts`): a project's ticks are read
  again when the page comes back into view or the connection returns, so a
  step someone else ticked shows without a reload. No realtime subscription:
  Realtime does not filter DELETE events by RLS, so an untick would tell an
  outsider the project id and step key.
- **Page weight:** the brief and the shoot day's line load only when shown
  (`next/dynamic`), so the project page and the pitch page are lighter than
  `main` (local build: 522.8 and 537.2 kB against 525.2 and 539.5 on `main`).
- `hub-order.test.ts` was never run (vitest only runs `.test.tsx` under
  `app/`); renamed and its stale skeleton patterns fixed. The three browser
  specs that read the guide or the brief open them by address.

## Verified
`npm run typecheck`, `npm run lint` (0 errors), `npm run test` (all pass,
including the design census and primitive ratchets), `npm run build`,
`npm run budget`. Not
verified: a browser look and the guide, brief and admin-path specs (a cloud
container cannot run the local Supabase stack).
