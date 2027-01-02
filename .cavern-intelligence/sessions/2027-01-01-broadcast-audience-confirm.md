# Session - 2027-01-01: the platform broadcast names who it reaches (BACKLOG 3.23 item 2)

The platform-wide in-app broadcast already exists: publishing an important hub post (or an incident) writes one notification to every account through a database trigger, with a confirm. What it lacked was saying how many people that is and what they will see. The confirm now counts the accounts (`countBroadcastAudience`, a head count of profiles) and shows the notification as it will read (`broadcastPreview`, `broadcastMessage` in `lib/hub/broadcast.ts`: the title, the body squeezed to one line and cut at 280 characters, as the trigger does). **No migration**: the first plan was a new table and function, but the trigger and the hub screen already are the broadcast, so the missing parts are read-only.

**Email stays out.** Which notifications may send email is Peter's call; it is the next step in the backlog, with the daily summary (#1984) as the only email path so far.

**Verified:** `lib/hub/broadcast.test.ts` (4 tests); typecheck; lint; a new step in `e2e/admin-actions.spec.ts` (an important draft's Publish now shows the count and the preview, Cancel leaves it unpublished) and the admin specs against a local stack and a production build (listed in the PR). Nothing was sent on staging or production.
