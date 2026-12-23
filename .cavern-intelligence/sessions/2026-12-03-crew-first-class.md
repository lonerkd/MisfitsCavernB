# Crew joins the routing — an island stage and a split surface

Owner report (Dec 3, 2026, bug burst): "Crew is separate and isolated from
routing and when selected from jobs just kills it."

## What was wrong

Crew was the suite's second-class destination. The repo's own island
coverage reference listed `/crew` under **Areas with no stage**: the Crew
page never described itself to the island, so on Crew the island had only
the route table's fallback — a borrowed name and next-place links — while
Jobs (and Editor, Studio, Projects, Portfolio, Lounge) all publish a real
stage with their own title, fields and actions. Crew was also missing from
the split screen's surface registry (`lib/split/core.ts` SURFACES), where
Jobs has sat all along: a pane could be Jobs, but never Crew, and
`surfaceOf('/crew')` resolved to nothing. The one thread from the Jobs
board to Crew was the island route table's fallback link chip — the
weakest control the island has (links are dropped first: they render only
on the open deck and fill deck keys last, after the page's own actions).

## What changed

- `app/(suite)/crew/page.tsx` — Crew now publishes an island stage via
  `usePillStage`, the same idiom as the Jobs board: module `crew`, title
  "Crew", and live fields (Shown / Open to work in the directory; On this
  project in project mode).
- `lib/split/core.ts` — Crew is a split surface (`{ id: 'crew', group:
  'Suite', href: '/crew' }`), so a pane can be Crew wherever it can be
  Jobs, and `surfaceOf` names it.
- `.cavern-intelligence/island-coverage.md` — regenerated
  (`npm run island:coverage`): `/crew` leaves "Areas with no stage"; Crew
  is the seventh registered stage.

## Tests (the pins for the path that broke)

- `lib/island/island.test.ts` — the route table pairs Jobs and Crew: the
  Jobs board and a job detail offer Crew by a real `/crew` href, and Crew
  offers the Jobs board back.
- `lib/split/core.test.ts` — Crew is in SURFACES / surfacesFor and
  `surfaceOf('/crew')` and `surfaceOf('/crew/<id>')` resolve to it.
- `app/(suite)/crew/page.test.tsx` — the page publishes its island stage
  (module `crew`, title "Crew", settled fields from the loaded read).

No migration. No assertion weakened; the suppressions file is untouched.
