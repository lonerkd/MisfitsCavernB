# Session — Global Brain layer 2, app half (Dec 4, 2026)

The app side of the brain's memory, on top of migration `20261203000300`
(PR #919, applied to production and staging and verified in both:
table present, 4 policies, RLS on, touch trigger present).

- `lib/supabase/brain-decisions.ts` wraps the table (my decisions /
  record / clear); `lib/brain/memory.ts` derives the dismissed set
  B1's `recommend()` already consumed and holds the log client-side
  (`useBrainMemory`: optimistic, rollback on failure, throws so the
  surface can say so).
- The dismissed set now feeds the ranking at every consumer — the
  island's controls (`BrainIslandControls`), the hub's ranking
  (`useProjectBrain`; the cavern's rooms stay the project's truth,
  unfiltered) and the Home line (`ProjectBrainLine`) — so a dismissal
  made anywhere silences the need everywhere, for that person only.
  The memory belongs to the signed-in person, never the view-as role.
- Dismissal is offered where needs surface: each island brain control
  carries a dismiss the Studio page publishes as a paired
  `Dismiss: …` action; the hub offers it on the next-up line and on
  each blocked room's door. Clearing a decision (the undo) is exposed
  by the wrapper and the hook — no surface renders a decision list
  yet, so the undo has no button in this slice.

Rebase note: the app commit was built before Layer 1 (#908) and the
island contextual rework (#915) landed, so the island wiring was
ported by hand onto the shared-assembly component (same memory
semantics, current structure), and two test mocks were re-pointed at
`@/lib/os/hooks`, where `useCurrentUser` now lives.

Verified: targeted suites 124/124 (wrapper 8, memory derivations +
hook + per-user ranking pin, the three consumer suites), tsc and
eslint clean on the touched files, bible regenerated.
