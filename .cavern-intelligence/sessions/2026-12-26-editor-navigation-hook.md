# 2026-12-26 — the editor's jumps and jump history move into a hook (3.92)

`components/editor/useScriptNavigation.ts` now owns jumping to a scene or a line (Preview scrolls and stays; any other view opens Write with the caret on the line, three lines below the top) and the jump history that Alt + ← / → walks; the page keeps its keyboard handler and calls the hook. `app/(suite)/editor/page.tsx` went from about 1,490 to 1,420 lines, with no change to what the editor does.

Verified: typecheck, lint, the hook's test (4 cases: a scene jump in Write, a line jump from the board opening Write, a Preview jump staying in Preview, Alt + ← walking back), the full vitest suite in the pre-push hook, and the editor's browser specs that jump on a fresh local stack in CI.

Left (3.92): formatting and insertion, import and autocomplete, then the text and open script.
