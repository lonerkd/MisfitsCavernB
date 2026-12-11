# 2026-12-11 — Island switching: island in split (3.69 slice 3, Run A part 2)

Owner doctrine (Dec 11): the island switches, workflows control. Slice 1 built the Map, slice 2 sent the controls home; this slice ends the island story — split gets the switching verbs too. Run A complete with this PR.

## What shipped

- **Slim parent island on /split** (`components/split/SplitIsland.tsx`): a frosted pill, bottom centre over the panes, carrying only switching verbs — **Map**, the **project switcher** (one verb, same as Caps+P; arrows/Enter/Esc), and **Linked as the disc** (state in words). Stack/swap/close stay in the split bar (the frame's own controls); Linked left the bar so it has one home. Each pane keeps its own surface picker.
- **The Map acts on the focused pane**: Enter/click navigates the focused pane; Shift+Enter / Shift-click / long-press sends the place to the other pane (`ToolMap` gained `onGoBeside`; off split it still opens a new split). The focused pane's place is lit, standing in it records the bounce ring, and the island's Map button names the focused pane. Picking a project re-points the focused pane at that project keeping its surface (hub when the pane names no project) and sets the active project.
- **Caps+W / Caps+P everywhere**: on the split page itself, and relayed from inside a pane (`PaneShell` → split chord `map`/`project`, validated in `lib/split/core.ts`) — never while typing, where W is a capital letter, exactly as on the full-screen island.

## Not touched, on purpose

Pane surface pickers stay (they name the pane's place; the Map is the keyboard/switching door). Loadouts/duets remain slice 4, only if the Map proves out. Disc sweep + pill census are Run B.

## Verification

Typecheck, lint, unit tests and build run locally before push; results on the PR's Verified line. New tests: SplitIsland (verbs, disc, project pick by click and keys), ToolMap onGoBeside, split chord validation. E2E: `e2e/split.spec.ts` extended — island present, Map navigates the focused pane only, Shift+click sends to the other pane, Caps+W relays from inside a pane.
