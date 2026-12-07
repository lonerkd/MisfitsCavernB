# 2026-12-07 — Jobs J3 finished: one search box, one status, one empty-state button

- `components/ui/SearchField.tsx`: the suite's search box (labelled `type="search"`, a clear button, Escape clears). Replaces the hand-rolled copies on Jobs (which had no label), Crew and Projects. The Jobs box takes the Crew look (40 px, radius 8).
- `lib/jobs/applicationStatus.ts`: the card's "Applied · …" used to print the raw status (`pending`); it now reads Pending / Accepted / Not selected, the same as "Applied to".
- `components/jobs/EmptyAction.tsx`: the four copies of the violet pill under an empty state are one component. A signed-out visitor to an empty board now gets "Sign in to post one" instead of nothing.
- Jobs J3 is done; the Jobs plan has no slices left open here.
