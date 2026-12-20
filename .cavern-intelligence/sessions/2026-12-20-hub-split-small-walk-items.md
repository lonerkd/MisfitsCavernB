# 2026-12-20: project page order, split screen's script, two small ones (3.83)

- **Project page:** on a phone the Next press is the first card, above the cavern's seven rooms (`nextPressSlot` in `app/(suite)/projects/[id]/page.tsx`); the cavern no longer repeats the Next press's "Also open" line (`hideAlsoOpen`). Desktop order is unchanged (cavern, Next press, phase, Path).
- **Split screen:** a project switch re-points a pane that names a project (as before) and now also an editor pane that holds `?script=<id>`, which is dropped so the editor opens the active project's own script (`dropScriptOnSwitch`, `lib/os/project-switch.ts`; the split page remembers which project it last pointed at so a repeat of the same switch changes nothing). Residual: if the target is already the active project, the pane is left alone.
- **Welcome:** the per-step "Skip" buttons say "Skip this step", apart from the page's "Skip for now" that leaves setup.
- **Profile:** the Projects count is the live projects (as the Projects page counts them); shelved ones stay in the list marked archived (`liveProjectCount`).
- **Found stale, not changed:** Write's Characters card already opens the characters; the island follows the address through Prep, Release, Post and Back, and leaves no selected zone (not reproduced).
- **Left in 3.83:** stored notices (a migration), the Production page's "Also open" line naming an earlier phase's brief, Settings' narrow column, the editor's blank line, Lounge's "0 of 2 online" and Crew open to work listing a QA account.

Verified: see the pull request's Verified line.
