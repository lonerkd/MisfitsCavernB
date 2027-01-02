# 2027-01-02: the night check of the full browser suite

Full suite on a fresh local stack from main plus the versions panel: 560 passed, 26 failed, 4 skipped, 5 did not run.

- **Fixed here:** ten failures were one axe violation (`label-content-name-mismatch`): Prep's "Also open" whole-card button (#2019) had an `aria-label` that hid its visible words. The button now names itself from its content; `e2e/your-workflow.spec.ts` matches that name. `e2e/community.spec.ts` matched "craft-talk" loosely and met the new Pin and Mute buttons (#1973); it now asks for the exact name.
- **Not fixed here (other lanes' surfaces; spec drift, not looked into):** board-editors, call-sheet-safety and call-sheets (a `getByLabel` now also matches the Call sheets region), island-tool-map, notes (the island's activity line repeats the note text), phone-dialogs (storyboard frame picker: Close sits under the title at 390 px), pitch-deck, crew-craft.
