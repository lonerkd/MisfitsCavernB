# Session - 2026-11-30: only the owner sets an emptied finishing path up again (BACKLOG 3.52)

The owner left this to the agent. If the owner removed every step, crew could set the whole path up again. Migration `20261130000100` adds `post_paths` (one row per project that has had a path; readable with the project, written only by the step trigger) and backfills projects with steps. A project emptied before this migration has no row, so its first set-up stays open once more. The path screen tells crew why there is no button. Apply to production, then staging, after merge.
