# 2026-12-20: the brain's offers, "Why this?" and Undo on the hub

**What:** the hub's cavern now shows the suggestion lane (the offers ranked below the blockers, each with a dismiss), "Why this?" on the next-up need (`components/brain/WhyThis.tsx`, shared with Home's line, which no longer has its own copy), and a "You set aside" list where a dismissal can be undone (`brain.clearDecision`, which existed with no button). The offers and dismissals ride the viewer's own memory (`brain_decisions`), as before.

**Found, not built:** the specs past B3 (`PROJECT-BRAIN.md`, `GLOBAL-BRAIN.md`) are workspace files outside the repository; the repo's own record of the brain ends at B3 plus Layer 1 (one shared read: paperwork, budget, brief and guide are already in `fetchBrainInput`, session 2026-12-03) and Layer 2 (memory). So there was no further spec to build from. The island's pill jumps have no second-action slot, so "Why this?" is not on the island (it needs a designed slot, not a button forced into a jump).

Verified: unit tests for the cavern; tsc; local-stack browser look: Why this? opens its reason, Dismiss moves the need to "You set aside", Undo restores it.
