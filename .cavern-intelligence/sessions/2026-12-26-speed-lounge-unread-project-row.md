# Session - 2026-12-26: two repeat reads (BACKLOG 3.76)

**The Lounge unread count.** `lounge_unread` (about 43 ms) reloaded, after a 700 ms pause, on every message insert the person could read, including their own sends and the conversation open on screen, which is marked read the moment it lands. `insertChangesUnread` (`lib/lounge/unread.ts`) now skips those: before, every readable insert caused one `lounge_unread` call; after, a send of one's own or a message in the open channel or conversation causes none (a hidden tab marks nothing read, so it still reloads). The server count is unchanged and stays the truth. **Not measured** on the owner's account; the logic is unit-tested (6 cases).

**The project row.** `getProjectRow` (`select *`) is read by the hub, the brain and the production reads as the page opens; asks within the same moment now share one request (`sharedFactRead`, joining only in-flight reads, so a later ask reads again and an edit is never shown stale). Before, the row was requested once per caller; after, once for callers that start together.

No migration. **Verified:** typecheck clean; `lib/lounge`, `lib/supabase`, `lib/brain` and `components/projects` unit tests pass (one PathPicker test flaked in the full run and passes alone and on a clean tree). No screen changed; not looked at in a browser.
