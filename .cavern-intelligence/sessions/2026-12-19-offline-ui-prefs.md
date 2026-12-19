# 2026-12-19 — Interface preferences save offline

**Why:** the film launch list's "queued writes offline beyond On set" (BACKLOG 3.63, 4.13). Table writes already wait on
the device offline (`lib/offline/write-queue.ts`); RPC saves wait only when on its allow-list, and the account's interface
preferences (theme, Guide set-up and guidance, tools seen, phase suggestions waved off, where you last worked, Caps-layer
keys) were not on it, so changing one offline said "Could not save that setting".

**What:** `set_my_ui_prefs` joins `QUEUEABLE_RPCS`. The function merges the keys it is sent over the account's preferences
(a shallow `||`), so the same patch means the same thing when it lands later. Its one caller, `saveUiPrefs`, builds the
answer when the save waits (an empty answer while the browser is offline): the copy this page holds with the patch on top,
told to every open view. With nothing read on the page yet it keeps no copy and tells no view, so nothing shows defaults
the account does not hold.

**Looked at and left** (in `backlog-detail.md` 4.13): `mark_lounge_read` (would mark unseen messages read), `log_writing`
(already retries by itself), pins, reactions and the `respond_to_*` decisions (depend on when they land),
`tag_scene_element` (returns a new id), `patch_project_settings` (ten callers read the whole settings it returns).

No migration.

**Verified:** `lib/os/uiPrefs.test.ts` (new, 3 cases), the offline queue's tests, typecheck, lint, build.
Not verified: a phone that goes offline, changes the theme and comes back, on a real account.
