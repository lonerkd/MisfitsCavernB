# 2026-12-24: the find bar keeps what is typed (BACKLOG 3.33)

The queued proof that #1502 cures the find bar losing a typed field. On a production build and the local stack, `editor-find-cast.spec.ts` "find & replace" passed 64 of 64 at 4 workers. With #1502's two product files (`CustomCursor.tsx`, `EcosystemTaskbar.tsx`) put back as before, 1 of 16 failed on a field's value. No product change. The spec's account names are now unique per parallel repeat.

To repeat it: select the test by line (`:47`), since `-g "find & replace"` also matches the describe title.

Also removed a stale 3.40 line: `crewRead.test.tsx` was already taken off the network by #1447.

**Verified:** see the PR's Verified line.
