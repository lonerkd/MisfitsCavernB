# 2026-12-10: the Projects page gets a head of its own (port of #955)

Ported #955 onto current main: Projects opened with an invisible title and one floating button above a
board of small cards, where Home and the editor open with a head and a hierarchy. It now opens like Home:
a display-voice `Projects` title, a one-line summary ("7 in flight, 8 in all", or "all delivered" when
nothing is in flight), and New Project beside it on a desk (the island's sheet still carries it on a phone).
`total`/`inFlight` were computed but unused on main; the head uses them, so `lint:ratchet` pruned the
page's stale `no-unused-vars` suppression count from 3 to 1 — removals only, the baseline only shrinks.

One adaptation: the pin test ships as `page-head.test.tsx`, not #955's `.test.ts` — vitest only includes
`app/**/*.test.tsx`, so the `.ts` name would never have run. **Verified:** see the replacement PR's
Verified line for exactly what ran in this port.

**Found and not done (from #955, for the next slices):** the project hub and Studio Overview both stack
the same large Phase panel with no lead "what to do now"; the Studio Overview mixes three card languages;
the board's columns stagger with uneven card heights and small card text; the department windows still
use small mono rows.
