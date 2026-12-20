# 2026-12-20 — The catalogue change feed's history recorded as 20261220120000

The feed's SQL was applied to production, then staging, from the file while it still carried the version `20261220110000`; the MCP apply stamped its own timestamp (`20261220111310` production, `20261220111405` staging) under the name `catalogue_change_feed`. #1290 then renamed the file to `20261220120000`. Checked on both projects: the function `internal.log_catalogue_change` and the four `*_catalogue_feed` triggers exist. The history row on each was re-keyed (`update … set version, name`, no DDL, nothing re-run) to `20261220120000` / `20261220120000_catalogue_change_feed`, so `main`'s newest file and each project's history agree.

**Fresh database:** `db:reset` from `origin/main` (e2cb190) applies all 236 files (236 history rows, newest `20261220120000`), four feed triggers present; `npm run db:drift` reports no drift (3933 objects).

**Left:** the production drift dispatch (its secret `PRODUCTION_DB_PASSWORD` is the owner's); `animation_and_anime_formats` and `format_stages` sit in history under timestamps (`20261220065849`/`082147` production, `065905`/`082542` staging) rather than their file versions: the same re-key would align them, not done here (not mine).
