# 2026-12-26 — Capture's outbox respects Data Saver and 2g (4.13)

`flush(userId, retryFailed, quiet)` in `lib/pocket/outbox.ts`: when the app sends on its own and the connection hint says Data Saver or 2g (`holdBackgroundWork`, from the kept-project refresh), files over 1 MB wait; notes and links go. The flusher component passes `quiet`; a capture just made and "Try again" never do. Test in `outbox.test.ts`: a large file is neither sent nor marked failed, the note beside it is sent.
