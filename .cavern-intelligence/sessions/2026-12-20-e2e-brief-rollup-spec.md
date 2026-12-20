# 2026-12-20: full e2e on e698203 (run 50629523610) and the brief spec

- **Counts (5 shards):** 375 passed, 3 flaky (`phone-editor`, `script-supervisor`, `breakdown`, each passed on retry), 8 skipped, **1 failed**: `e2e/brief.spec.ts:60`. Shard 1: 61/1 flaky/4 skipped; 2: 75/1/2; 3: 75/1/2; 4: 88; 5: 76 + the failure.
- **Cause (a stale spec, not a product bug):** #1286 made the brief open as a summary ("What you told us"); the phase tabs sit behind "Answer them all now". The spec waited 120 s for a `Development` tab that was not shown. It now clicks that button first.
- **Proof:** locally (production build, local stack) `brief.spec.ts`: 3 passed, 0 failed; before the change the same test failed in two repeats.
- **#1091:** this run was red, so it is not the closing proof. A fresh full-tier dispatch on the main that includes this fix is needed; its counts and HEAD go in the next note.
