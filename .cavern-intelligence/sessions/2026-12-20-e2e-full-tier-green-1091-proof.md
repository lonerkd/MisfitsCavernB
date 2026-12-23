# 2026-12-20: the full e2e tier is green on main `8a850ce` (run 50638678665)

- **Run:** `E2E (scheduled)` 50638678665, suite `full`, dispatched on `main` at `8a850ce` (#1320, the admin sweep counting the Health screen). Conclusion: success.
- **Exact counts, 5 shards:** 375 passed, 5 flaky (passed on retry), 8 skipped, **0 failed**. Shard 1: 71 passed. Shard 2: 74 passed, 1 flaky (`phone-editor`), 4 skipped. Shard 3: 58 passed, 2 flaky (`hiring`, `island-onset-clock`), 2 skipped. Shard 4: 82 passed, 2 flaky (`island`, `themes`). Shard 5: 90 passed, 2 skipped. No shard hit the Supabase-start flake.
- **The road to it (each fixed for real, no assertion weakened):** `c13fe2b` red (`phases`, `themes`: #1304); `e698203` red (`brief`: the spec predated the rollup, #1312); `bc93626` red (`admin-sweep`: Health tab not in the screen list, #1320); `8a850ce` green.
- **#1091** was already closed from an earlier green scheduled run; this is the closing proof the issue asked for, on a stated main HEAD.
- **Still flaky, passed on retry (unfixed, named):** `phone-editor`, `hiring`, `island-onset-clock`, `island`, `themes`, plus `script-supervisor`, `breakdown`, `lounge` in earlier runs.
