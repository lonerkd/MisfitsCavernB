# 2026-12-12 — One project verb, both panes together (3.67 slice 5)

Owner (Dec 12): build what was specced and never finished. 3.67's backlog text still listed slice 3 (the island in split) as open; it was built as 3.69 slice 3 (#1104), so the entry is corrected here and slice 5 is built.

## What shipped

- **One project verb** (`lib/os/project-switch.ts`, `useSwitchProject`): set the active project, and re-point a page whose address names the old project (`/projects/<id>`, `/projects/<id>/pitch`, `?project=`) at the new one, keeping the place. Used by the island's project row (click and the keyboard pick), the command palette and the phone's project sheet; the Studio header already opens the island row. The palette used to jump to the Studio; switching is not opening, so it stays where you are now. The island row's "›" (open the project's page) is a different verb and stays.
- **Split answers the verb**: the hook dispatches a cancelable `mc-switch-project` first; on /split the page cancels it and re-points both panes (a pane that names no project, like the script or the Studio, already follows the active project). A switch made inside a pane or another tab reaches the split page through the shared active project (`storage` on `mc_active_project`), so both panes follow it too; inside a pane the hook leaves the re-pointing to the split page so the two never race.
- **The pane bar names places, not addresses**: the address text is gone; the bar reads the place (its picker) and "in <project title>" for panes that work in a project (`followsActiveProject` in `lib/split/core.ts`).
- **The scheduled e2e's red (#1091)**: 85 specs chose their project through the Studio's native select, removed in #1101. They now go through `e2e/support/project.ts` — `chooseProject` (the Studio's `?project=` link, then waits for the switch), `chooseProjectNamed` (the island list, by title), `studioProjectHeader`, `activeProjectOf`.

## Not touched, on purpose

The other places that set the active project and then go somewhere (Your Day, Continue, the Lounge's DM hop, a call sheet, welcome, the projects list) are "open this project", not switching. Loadouts/duets stay 3.69 slice 4.

## Verification

See the PR's Verified line.

## Also fixed: a hydration error on /editor?view=write

The `mobile-audit` page-error spec failed on every PR since #1113 (#1113, #1117–#1121 heads): `/editor?view=write` threw React #418. #1113 read the address in `activeView`'s state initializer, so the server rendered Preview and the client's first render Write. The editor now starts on Preview in both and reads the address once, in the first render after hydration (`useHydrated`).
