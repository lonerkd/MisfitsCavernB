# 2026-12-26: backlog claims read against the databases

Read against both migration histories and `information_schema` today:

- 3.14 said `20261224120000_client_errors_redact_message_path` was not applied and the owner list said to apply it. It is applied on production (two history rows) and staging. Both lines are corrected.
- `internal.cast_list_backup` (owner list, drop) still exists on production, so that line is true as written; the drop stays the owner's.

Not changed here: 3.33, 3.42, 3.44 (settled by #1774); 3.21 and 3.63 (another lane); the owner decisions (listed, not decided).
