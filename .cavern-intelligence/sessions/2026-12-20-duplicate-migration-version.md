# 2026-12-20: two migrations on main shared one version (main CI red)

`20261220110000_catalogue_change_feed.sql` (#1287) and `20261220110000_format_stages.sql` (#1285) merged within minutes of each other with the same version, so `supabase db start` stopped at the second (`schema_migrations_pkey` duplicate) and `database` and `checks` went red on main (run on `a523a75a`). Production already holds `format_stages` (as `20261220082147`) and does not yet hold the change feed, so the change feed is the file renamed: `20261220120000_catalogue_change_feed.sql`, content unchanged. Nothing was applied anywhere under the old version, so no history is edited.

**Still to do (owner or the migrations session):** apply `20261220120000_catalogue_change_feed.sql` exactly as written to production, then staging, then dispatch `production-drift.yml`. Staging also lacks the older unapplied ones listed in STATE.

Verified: the local stack starts and applies every migration through `20261220120000` after the rename (it stopped at `20261220110000` before).
