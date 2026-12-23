# 2026-12-20: full e2e on bc93626 (run 50634374496) and the admin sweep's tab count

- **Counts (5 shards, main `bc93626`, which holds the brief spec fix #1312):** 375 passed, 5 flaky (passed on retry: `island-onset-clock`, `lounge`, `phone-editor`, `island`, `themes`), 8 skipped, **1 failed**. Shard 1: 59 passed, 1 flaky, 2 skipped; 2: 70, 1 flaky; 3: 74, 1 flaky, 4 skipped; 4: 90, 2 skipped; 5: 81, 2 flaky, 1 failed. No shard hit the Supabase-start flake.
- **The failure:** `admin-sweep.spec.ts`. The Admin shell gained a Health tab (A3) and the spec's screen list stayed at 13, so the tab count was 14. `/admin/health` is in the list now (heading "Platform health").
- **Proof:** locally (production build, local stack with `20261220140000` applied): `admin-sweep` 2 passed, 0 failed. Before applying that migration the Health screen showed "Could not load usage", as it should with the function missing.
- **#1091:** this run was red on one spec, so it is not the closing proof. One more full dispatch on a main with this fix is needed.
