# Session - 2026-12-26: the Lounge's thread chip, reactions and search scope on the shared Button (BACKLOG 3.73 Wave 4)

The "N replies" chip, each reaction chip (now a named, pressed toggle: "👍 2, remove your reaction") and the search panel's "here / everywhere" scope pills use `Button`; three raw buttons leave the adoption baseline. `paper-status-colours.test.ts` now asserts reactions go through `Button` with `aria-pressed`. **Left, on purpose:** the channel rail's rows and the search-result rows are list rows, not buttons, and there is no row primitive (a design call for the owner); the composer and message-edit textareas.

**Verified:** typecheck, lint, the Lounge unit tests (44), `e2e/lounge.spec.ts` (2) on a production build against the local stack, and a real-browser look at a channel with a reply chip and reactions at 1280 and 390 px.
