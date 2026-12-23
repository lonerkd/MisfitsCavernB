# Session - 2026-12-23: e2e checks that could pass on a page that never loaded

- "Outsider / non-admin sees nothing" checks now wait for the loaded screen first (the Studio's "Start a project"; the proxy's redirect home) before asserting absence: casting-candidates, character-insights, world-locations, the four admin specs. split-phone asserts there are buttons before measuring them.
- `script-branches` waits for the branch list: pressed earlier, the app only says "try again in a moment".
- **Found, not fixed (product, editor):** after switching from a branch back to the original, text typed at once can be overwritten by the late load: the editor shows the old words and "Saved", and the edit never reaches the database. Reproduced 2 of 4 by `script-branches` (line 54). Done when that spec passes 4 of 4 unchanged.
- **Open:** `call-sheets` failed twice in run 51253277152 (still "Draft" after Send), passed 6 of 6 locally. Cause unknown.

Verified (local stack, production build, Chromium 1255): the three outsider tests, the four admin negatives and `admin-path` pass; `split-phone` 3 passed. The print-dialog step of casting-candidates, character-insights and world-locations fails on this Windows machine in lines this change does not touch (passed in CI). `script-branches` passed 2 of 4 (the bug above).
