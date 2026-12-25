# 2026-12-24: the Lounge unread flake, read again

BACKLOG 3.78 said `e2e/lounge.spec.ts` "unread until opened; pin, edit, search" failed about one run in three on `main`. On `3334c337` (production build, local stack) it passed 12 of 12 at 4 workers, then 24 of 24 at 8 workers, with no retries. Main has since moved: #1502 (typed text in controlled fields) and #1539 (Realtime tests wait until a change is being listened to).

Nothing changed in the spec or the app. The entry now says so; it stays open as an earlier failure with no known cause, to be reopened with the run that names it.

Also re-read the same night: the editor's "first seconds" finding is closed (3.78, 16 of 16 and 144 of 144).

Verified: ran the spec as above. Docs only, so no build of the change or screen. Not verified: the scheduled run on CI.
