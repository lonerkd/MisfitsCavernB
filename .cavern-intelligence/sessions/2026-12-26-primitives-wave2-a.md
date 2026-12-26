# Session - 2026-12-26: primitive adoption, Wave 2, batch A (BACKLOG 3.73)

Four single-control files moved onto `<Button>`: the jobs board's `EmptyAction` (its own violet pill is gone; it is the quiet button, or a link when it has an `href`), the Path's "I did this" in `NextCard`, the portfolio's "One-sheet" button and its "Copy" page-link button. Raw controls 727 to 723 (baseline and design census shrunk). Layout and behaviour are unchanged; the look is the shared one.

**Verified:** typecheck, lint, the jobs, portfolio and guides unit tests, a new `EmptyAction` test; a production build against the local stack, where I looked at the jobs board's "No role matches" state at 390 and 1440 px. **Not looked at:** the `NextCard` button, the one-sheet button and the Copy button (they sit on screens that need a project with a guide step and a published portfolio). **Skipped on purpose:** controls with their own skin (CategoryChips, Continue, TimeBox's ruled cells, BriefHints' inline Undo).
