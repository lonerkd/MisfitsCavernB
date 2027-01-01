# 2027-01-01: sandbox allowlist completed (deep review #1911 P3)

Checked every function in `20261228000600_sandboxes.sql` (and its `20261228000700` companions) against `database-and-security.md` §2.D. All were listed except `internal.sandbox_caps()` (the immutable caps snapshot read by `sandbox_open`/`sandbox_stage`) and `internal.sandboxes_expire()` (the pg_cron worker expiring open/in-review sandboxes and deleting expired/abandoned ones after 7 days). Both rows added; no code or schema change.
