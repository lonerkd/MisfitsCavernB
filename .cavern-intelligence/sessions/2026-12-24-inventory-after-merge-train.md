# 2026-12-24: `main` red after #1470, #1468, #1469; nightly review #1405 triaged

**Red `main`.** `checks` failed on `8c9432e9`: `bible/inventory.md` said 227 e2e specs, the tree has 228. #1469 added a spec and passed against an older `main`; the two pull requests do not conflict, so only `main`'s own run showed it. The CI runs for the two earlier merges were cancelled by the next one. Fixed by `npm run bible`. **Next time:** after merging a pull request that adds a spec or a route, run `npm run bible` on the merged `main` before the next merge.

**#1405, checked against `main` and both databases.**
- Resolved: `20261219170000` and `20261219180000` are in production's and staging's migration histories. CI run 51253256267 failed on the same stale-inventory step, not on code. The admin health page's literal styles are gone. `claude/p4-thin-wrappers` and `claude/island-why` no longer exist and `studio-breakdown` is listed in `branches-to-delete.md`. The push send deadline shipped (#1426) and the Discord routes have tests.
- Open, owner: five migrations (`20261221120000` to `20261224120000`) are on neither database, so the drift check stays red.
- Open: #1374 (`real-data.spec.ts` promos, cause unknown; #1422 will name the empty field on the next failure).
- Seen: *Supabase Preview* fails on `main` ("Remote migration versions not found"): both histories hold hand-applied versions whose timestamps differ from the file names. Not a required check.

**Verified:** `npm run bible` and `sync-intel` change only the inventory line; histories read with `list_migrations`. Docs only; no screen.
