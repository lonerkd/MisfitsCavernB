# 2026-12-12 — A switch for every notification kind (3.53 slice 5a)

Owner (3.53): "design and build around the deep knowledge we can get from
these tools and the context". "Why this?" told people "No switch in Settings
turns this kind off" for the permit, call-sheet-changed, cut-notes,
budget-changed and milestone-near notices, and for mentions, tasks, notes,
reviews, signing, auditions and announcements.

## Shipped (no migration)
- `lib/notifications/prefs.ts`: `SWITCHABLE_KINDS` (13 kinds) stored as `notification_prefs.kinds = { type: false }`;
  `typeEnabled` reads it, so the bell, the live bell and the push sender
  (single and held release) all obey it with no other change. `readPrefs`
  keeps only a real `false` for a kind that has a switch.
- `lib/notifications/kinds.ts`: each kind's label, hint and group
  (`KIND_SWITCHES`) and the always-on reasons, kept out of `prefs.ts`
  because the bell loads `prefs.ts` on every page (the first push put five
  pages 0.3 to 1.8 kB over `performance-budget.json`). A test keeps the
  two lists equal. The bell now loads "Why this?" text only when it is
  opened (a one-line `Skeleton` while it comes), which took every page back
  under budget with room to spare.
- `ALWAYS_ON_KINDS`: call sheet, crew, support and report have no switch, each
  with its reason, which "Why this?" now shows instead of "No switch".
  Decided here (not by the owner): each says where the person works or waits
  on their answer, so switching it off loses work, not noise.
- Settings › Notifications regrouped: People, Your projects, Project alerts,
  From Misfits Cavern, Delivery (push, quiet hours). The three older switches
  now carry the names "Why this?" already used (Replies, Jobs, Product news),
  and their hints say what really sends them (the old "Job & casting alerts:
  new roles matching your profile" described nothing the app sends).
- Tests: every switchable kind defaults on and turns off; always-on kinds
  cannot be switched off by a stored value; every kind the app sends has a
  switch or a reason (`why-coverage.test.ts`).

## Left (3.53)
Muting one project (a migration: notifications carry no project), the send
time chosen from the hours a person reads, a digest, email.
