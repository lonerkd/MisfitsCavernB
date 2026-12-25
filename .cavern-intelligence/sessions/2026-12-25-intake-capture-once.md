# 2026-12-25: Capture keeps a note or link once (3.87)

The intake table (`intake_items`) is applied to production but no screen used it. The phone's outbox (`lib/pocket/outbox.ts`) now checks the person's keys before sending a note or link: a repeat is not added to the library again and the sheet says "was already in <project>, so it was not added again". A new one is added to the library first and its key recorded after, so a failed library write never leaves a key that would hide the retry; failing to record the key does not retry the add. No signal on the key check leaves the capture waiting. No migration.

**Verified:** `vitest lib/pocket` (31 passed, 5 new), `tsc`, eslint on the two files. **Not verified:** a browser run on the phone sheet; staging's migration state. **Left:** see `backlog-detail.md` 3.87.
