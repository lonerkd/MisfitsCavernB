# 2026-12-12 — Mute one project (BACKLOG 3.53 slice 5b)

**What:** a person can mute one project's notifications. "Mute this project" sits under "Why this?" in the bell for any notification about a project (not for the four always-on kinds); Settings › Notifications lists muted projects with Unmute. Nothing from a muted project reaches the bell or the phone, except call sheets, crew invitations, support cases and report outcomes.

**How:**
- Migration `20261212210000_notification_project_mute.sql`: `notifications.project_id` (FK, `on delete set null`, full index). A `before insert or update` trigger (`internal.notifications_project`, security invoker, all logic inline because signed-in users have no usage on `internal`) fills it from the link (`?project=`, `/projects/<id>`, `/call/<id>` through `call_sheets`, `?script=` through `scripts`), ignores a value a signed-in sender sends, keeps it unchanged when the recipient updates their row, and nulls it when the sender cannot read that project (RLS), so a link cannot leak a project's existence. `notify_review` and `notify_signing` set it directly.
- `lib/notifications/prefs.ts`: `muted` in the prefs (valid ids only, at most 200), `notificationWanted`, `withMuted`, `isAlwaysOn`. The bell, the live bell, `dispatchNotification` and `releaseHeld` all use `notificationWanted`.
- `lib/supabase/notifications.ts`: `setProjectMuted`, `mutedProjects` (titles for Settings).

**Tests:** `prefs.test.ts` (muting block, `isAlwaysOn`), persona `notification-project.test.ts` (8 cases: link forms, a signed-in sender cannot set or spoof it, Riley gets null, the recipient cannot change it, signing notices carry it, a deleted project nulls it), `push.test.ts` (a muted project's notice is not pushed; its call sheet still is).

**Not covered:** the casting-tape notice links to `/studio` and audition-day notices have no link, so they carry no project and cannot be muted yet.

**Owner step:** apply `20261212210000` to production, then staging, after merge.
