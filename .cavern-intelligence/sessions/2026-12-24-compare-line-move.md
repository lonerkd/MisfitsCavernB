# 2026-12-24: a paragraph moved inside a scene reads as moved (BACKLOG 4.12)

Compare showed it as a cut plus new writing and counted the words twice. `lib/scriptos/compare.ts` now marks a block
(four words or more, same element types) removed in one place of a paired scene and added in another as **moved**: its own
mark and colour, a count, the change list and the printed report say so, and no words are counted. Review mode is unchanged.

**Verified:** see the PR's Verified line.
