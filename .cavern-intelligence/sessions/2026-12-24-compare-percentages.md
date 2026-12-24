# 2026-12-24: percentages in Compare (4.7)

- **Scope as written:** the backlog said "percentages in compare (page / scene / character filters)". Compare's filters are the kinds of line (dialogue, action, heading); there is no character filter, so no percentage by character was built (left in BACKLOG 4.7 with the question: what does a share by character count: cues, lines, scenes?).
- **Built:** the numbers panel shows, beside each count, the share that differs: scenes (added, cut, changed or moved, of the scenes in either version), pages touched of the later version's pages, and per kind of line the lines that differ of the lines compared (a renamed-only line is no difference). Whole percents; a change never rounds to 0%; nothing to measure shows no percent (`sharePercent`, `compareShares`).
- Tests: `lib/scriptos/compare.test.ts` (4 new, red first), `e2e/compare-versions.spec.ts` (three assertions).

Verified: tsc, eslint on touched files; compare unit suites; local stack with a production build: `e2e/compare-versions.spec.ts` (3) passes. Not verified: a real phone.
