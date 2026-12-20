# 2026-12-20 — admin_platform_usage applied to production and staging

`20261220140000_admin_platform_usage` (#1311) applied from its file, production then staging; history rows re-keyed to the file version (`update` only); read back on both; `anon` cannot execute it on either. The drift dispatch still waits on the owner's `PRODUCTION_DB_PASSWORD`.
