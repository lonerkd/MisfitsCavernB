# 2026-12-24: every control clears the island on a sideways phone (BACKLOG 3.41)

`e2e/phone-core-surfaces.spec.ts` now also centres each control on every core surface, at 393x852 and 852x393, and fails if a press there would land on the island. No defect found. With the island forced over the page the check fails, so it can catch one. The 3.56 line saying there were no per-surface specs at these sizes was stale.

Not covered: controls outside `main` (dialogs have `phone-dialogs.spec.ts`), `/cavern` (a full-screen cave), a real iPhone.

**Verified:** see the PR's Verified line.
