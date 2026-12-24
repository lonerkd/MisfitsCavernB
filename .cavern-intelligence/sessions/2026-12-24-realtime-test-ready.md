# 2026-12-24: database-change tests wait until Realtime is listening (BACKLOG 3.37)

- **Seen:** `bible-casting-realtime`'s first case failed in full local integration runs and passed alone.
- **Cause, measured:** `SUBSCRIBED` came at 37 ms, the postgres_changes "ok" system message at 1509 ms, and a row inserted at 714 ms was never delivered. The test waited 500 ms after `SUBSCRIBED`.
- **Fixed:** `realtime.test.ts` already waited for that message; the wait is now `tests/integration/support/realtime.ts`, used by it, `entities-realtime` and `bible-casting-realtime`. No app code.

**Verified:** see the PR's Verified line.
