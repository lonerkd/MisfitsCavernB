# 2026-12-12 — push test expects the badge (fix for #1138)

#1138 added the unread count (`badge`) to every push payload for the installed app's icon, but `tests/integration/push.test.ts`
still expected the old five-key payload. That one failed check stopped the test before it removed its devices, so Jordan's and
Riley's leftover devices broke five later tests in the same file (counts of 3 instead of 1, "no devices" with a device). Main's
`database` check was red from #1138's merge, which blocked every open PR.

- The payload check now expects `badge`: the person's unread count, read the same way the dispatcher reads it.
- The test's clean-up moved into a `finally`, so a failed check there can no longer leave devices behind for the tests after it.

Verified: `npx tsc --noEmit` and eslint on the file passed; the integration run itself needs the local Supabase stack, which a
cloud container cannot start, so CI's `database` job is the check. No app code changed.
