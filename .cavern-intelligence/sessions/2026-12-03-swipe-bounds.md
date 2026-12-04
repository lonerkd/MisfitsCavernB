# Session - 2026-12-03: a swipe lands on content — the board's empty pages and the Lounge's sideways drag

From the owner's phone shots the same evening: on the projects page, swiping dragged the list sideways into empty space; on the Lounge's channel list, a red arrow swept across the panel — "the layout n all". One family underneath both: a scroller with no bounds on what a swipe can reach.

What the code said:

- **The projects board is a sideways pager on a phone** (`globals.css`, ≤760px: `scroll-snap-type: x mandatory`, one phase a screen). All five phases were pages — including the phases that hold no projects, each a header over a drop area at least 60vh tall. The owner's projects live in one or two phases, so most of the swipe journey was screens of nothing, and the last page the swipe could settle on was an empty phase, not the last project. The drop area's tall minimum also trailed void below the last card of a populated column, and the board scroller contained no overscroll, so a hard swipe at the end dragged against the page behind.
- **The Lounge's list pane is a scroller whose sideways overflow was implicit** — `overflow-y: auto` makes `overflow-x` compute to `auto`, so the panel could be dragged sideways whenever anything in it ran wide, and its scroll ends chained the gesture onward. The rail, crew and conversation scrollers had the same shape. (The "‹" tab in both shots is not the app's: no component renders it — it sits at a different height in each shot, the browser's own draggable back tab.)

What changed:

- **Projects** (`app/(suite)/projects/page.tsx`, `app/globals.css`): a phase column that holds nothing is marked (`data-empty`), the board is marked when anything is shown (`data-has-shown`), and on a phone an empty column is not a page (`display: none` under that pair). The swipe now pages only through phases that hold projects, so its last stop is the last project. The drop area is marked (`mc-board-drop`) and its 60vh minimum is a desk size: on a phone a column is exactly its cards, so the list ends at the last card. `overscroll-behavior-x: contain` stops an end-of-board swipe there. The desk is untouched — every column still renders there, where an empty phase is a drop target; the one-card-per-row separated layout the owner likes is unchanged. A touch user loses nothing: phase moves on a phone never ran through the empty columns (the card's drag is a mouse gesture, its Alt+arrow move a keyboard one).
- **Lounge** (`app/globals.css`): the phone list pane is `overflow-x: hidden` with `overscroll-behavior: contain`, and the rail, crew and conversation scrollers get the same pair — their rows are built to ellipsize, so sideways scrolling there could only ever show void.
- **Pins**: `app/(suite)/projects/board-swipe.test.tsx` — source pins for the page wiring and the stylesheet rules, in the house source-pin idiom (the Lounge's phone CSS is pinned the same way in `LoungeRail.test.tsx`, still green).

Judgment calls, named:

- **The Lounge's list pane stays one long scroll** (channels, then people, then crew stacked). The owner's arrow may have meant that too; restructuring the pane's information order is a design decision, not a bounds fix, so it is recorded in the backlog instead of decided here.
- **No e2e spec**: the board's populated phases are the owner's own data, which a spec cannot hold; the behaviour is pinned at the source/CSS level and the residual real-phone check is named in the PR.

Verification: typecheck clean; lint clean on the touched files; the new pins (7) and the Lounge's phone pins (15) green; every file that failed under load re-run in isolation (numbers and the one honest caveat in the PR body); `eslint-suppressions.json` unchanged vs main. No migration. The production build is the PR's own Vercel preview + CI: two local build attempts were starved out on this VM (load above 20 on 1.5 shared CPUs, under a gigabyte free), so the build is verified there rather than locally — named plainly here rather than claimed.
