# 2027-01-02 — panels that draw themselves keep the keyboard inside (pack 50, first slice)

**Found.** The shared `Modal` traps Tab, closes on Escape and hands focus back to the opener. Three panels that draw their own dialog did not do all three: the phone `BottomSheet` (aria-modal, no Tab trap), the Lounge side panels (`LoungePanels`: focus never moved in, so Escape only worked after a click inside; no return) and the portfolio lightbox (`PortfolioView`: window Escape only, focus never moved in or back). The editor's own menus and dialogs (`EditorHeader`, `ShareScriptButton`, `EditorLeftNav`, `TagBar`) are the script-editor lane's and were not touched.

**Fixed.** One hook, `lib/ui/useDialogFocus.ts`: focus moves into the panel (or its `data-autofocus` field), Tab and Shift+Tab stay inside, Escape closes, focus returns to what had it. The three panels use it. Tests: `lib/ui/useDialogFocus.test.tsx` (2) and the existing `BottomSheet` tests.

**Left for this topic:** menus (`role="menu"` in `EditorHeader`, `EditorLeftNav`, `JobCards`: arrow keys, Escape, focus return), the command palette and the island's tool map, the rail. Listed in BACKLOG 3.95's neighbour, pack 50.
