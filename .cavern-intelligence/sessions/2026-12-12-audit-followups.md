# 2026-12-12 — follow-ups to #1121's save and dismissal fixes

A review of #1121 (merged at the owner's choice without a browser look) found three things to tighten:

- **A save that can never land stopped being retried for ever.** #1121 made a failing script save keep retrying on a
  backing-off timer. Two failures cannot be fixed by trying again: the stored shared document is unreadable (the save
  refuses to write over it) and a refused write (Postgres 42501). Those now stop the loop and say once: the server copy
  cannot be read, the words are kept on this device, reload to try again. `isPermanentSaveFailure` in
  `lib/scriptos/send-gate.ts` decides, with a unit test. A new edit still tries again.
- **The dismissal toast fired with no script open.** `useDismissedWarnings` with an empty key (the Character Bible
  before a script id) blamed the device. It now says nothing there, and the message no longer names the script, since
  World insights uses the same hook. Test in `CharacterWarnings.test.tsx`.
- **Your Day's owner alert could send `in.(null)`.** An issued sheet with no day number is no longer put in the day
  lookup (`lib/supabase/today.ts`).

Checked and left: a read-only viewer looping on refused saves. The `scripts` update and select policies are the same
test (`can_access_project`), so no one who can open a script for writing is refused the update.
