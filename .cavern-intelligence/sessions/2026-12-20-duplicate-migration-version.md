# 2026-12-20: two migrations on main shared one version (main CI red)

`20261220110000_catalogue_change_feed.sql` (#1287) and `20261220110000_format_stages.sql` (#1285) merged within minutes of each other with the same version, so `supabase db start` stopped at the second (`schema_migrations_pkey` duplicate) and `database` and `checks` went red on main (run on `a523a75a`). Production already holds `format_stages` (as `20261220082147`) and does not yet hold the change feed, so the change feed is the file renamed: `20261220120000_catalogue_change_feed.sql`, content unchanged. Nothing was applied anywhere under the old version, so no history is edited.

**Still to do (owner or the migrations session):** #1292 found the change feed's objects already on production and staging (probed by object, under whatever version they were applied). Do not run the file again: record `20261220120000` in each project's migration history (or confirm the history row already stands under another name), then dispatch `production-drift.yml` once its secret is set.

Verified: the local stack starts and applies every migration through `20261220120000` after the rename (it stopped at `20261220110000` before).

**The gate:** `migrations-append-only` fails on any rename of a merged migration and the gate runs from the base branch, so this PR cannot change that rule for itself. The file was never applied anywhere under the old version; merging this needs the owner's say (an admin merge or a gate change landing first).
