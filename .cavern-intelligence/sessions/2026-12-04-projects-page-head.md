# 2026-12-04: the Projects page gets a head of its own

Looked at Home, ScriptOS, Projects, the project hub and Studio Overview side by side. Home and the editor open with a clear head and a hierarchy; **Projects opened with an invisible title and one floating button above a board of small cards**. It now opens like Home: a display-voice `Projects` title, a one-line summary ("3 in flight, 8 in all"), and New Project beside it on a desk (the island's sheet still carries it on a phone).

**Verified:** `page-head.test.ts` (source pins, as `board-swipe.test.tsx` does), typecheck; looked at on a production build against the local stack (see the PR).

**Found and not done (for the next slices):** the project hub and Studio Overview both stack the same large Phase panel with no lead "what to do now" (Home leads with it); the Studio Overview's stat tiles, notes tabs and budget card use three different card languages; the board's columns stagger with uneven card heights and 11 px card text; the department windows still use the small mono rows. ScriptOS's side panels (streak grid, sprint, earned) are dense and equal-weight.
