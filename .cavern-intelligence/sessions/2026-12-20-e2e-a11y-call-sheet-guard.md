# 2026-12-20 — e2e #1091: accessibility fixes and an issued call sheet stays issued

- **Path map:** the stage buttons' accessible name ("Production: 3 places ahead") did not contain their visible text because the name and the count had no space between them in the DOM; a space is added (`components/path/PathMap.tsx`).
- **Script preview:** the preview page scrolls, so it is now a focusable, labelled region (`components/editor/PreviewView.tsx`), which axe's scrollable-region-focusable rule requires.
- **Call sheets:** a save already in flight when a sheet is issued came back with the pre-issue row and could put the panel back to Draft; a row with a lower `version` than the one held is now ignored (`CallSheetsPanel.tsx`). The failure could not be reproduced on demand (the spec passes alone), so the guard is not proven by a red-then-green run.
- **Left (#1091 stays open):** `e2e/mobile.spec.ts` Pocket times out at 120 s locally (the Capture sheet opens, the later steps don't finish); the full tier needs a re-run after this merges.

Verified: `tsc --noEmit`; unit tests for components/studio/production, components/editor, components/path; `e2e/accessibility.spec.ts` passes locally (every page) after the two fixes; `e2e/call-sheets.spec.ts` passes alone twice.
