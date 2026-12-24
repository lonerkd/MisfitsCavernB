# 2026-12-24: the lined script's failed read, and the clipped Shot field (3.37)

On top of #1538 (loading state and first scene, merged while this was in progress): a failed scene read now says "Could not load the scenes." with Try again, not "Add a scene"; the Shot field is 200px, so "No shots planned" fits at 390px.

Also: a scene with no take yet lost its grid (`repeat(0, 28px)` is invalid CSS), so each line number sat above its words; fixed, and `e2e/script-supervisor.spec.ts` now covers it and the failed read with Try again.

Verified: `e2e/script-supervisor.spec.ts` 3/3 on a local stack and production build (the line-beside-words check failed before the fix); the failed state and Shot field looked at, 1400px and 390px.
