# 2026-12-20: migrations line brought up to date

Production and staging were compared with `main` by `list_migrations` and by probing the objects each file makes (`search_suite` with four arguments, `item_versions` entity/board/snapshot columns, `get_recent_work`, the pack formats CHECK, `project_formats.stages`): all present on both, so nothing was left to apply. STATE's migrations line said otherwise and is corrected. The drift check cannot run until `PRODUCTION_DB_PASSWORD` is set (owner). #1216 (apply on merge) was left a draft: it needs the owner's migrate secrets and his yes, and merging it without them would drop the push drift trigger for a workflow that cannot run.

Verified: `list_migrations` and object probes on both projects; `node scripts/check-state-facts.mjs`.
