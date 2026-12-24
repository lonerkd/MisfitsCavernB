# 2026-12-24: the drift check sees table and column grants (BACKLOG 3.65)

- `supabase/fingerprint.sql` gains `grant table` and `grant column` lines for `public`, `internal` and `storage.objects`; before this only function EXECUTE grants were recorded. No grant changed, no migration.
- Read-only comparison before merge: the 563 lines are identical (count and md5) on the local build, staging and production.
- In `internal` only grants to a non-owner are listed: production keeps `internal.cast_list_backup` (owner's drop decision), which no migration builds.
- Left: the alignment migration for the three tables the audit found (backlog).

**Verified:** see the PR's Verified line.
