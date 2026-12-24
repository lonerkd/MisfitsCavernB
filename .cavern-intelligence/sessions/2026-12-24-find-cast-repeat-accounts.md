# 2026-12-24: the find-and-replace spec repeats in parallel (BACKLOG 3.33)

`editor-find-cast.spec.ts` now names its accounts uniquely per parallel repeat, so `--repeat-each` needs no local edit. Also removes a stale 3.40 backlog line (#1447 had already taken `crewRead.test.tsx` off the network).

Extra evidence for #1522: 64 of 64 at 4 workers on `3d847317`, and 1 of 16 lost a field with #1502's two files reverted. Select the test by line (`:47`); `-g "find & replace"` also matches the describe title.

**Verified:** see the PR's Verified line.
