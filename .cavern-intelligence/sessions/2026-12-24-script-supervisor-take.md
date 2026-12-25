# 2026-12-24: logging the next take while the last one saves (BACKLOG 3.37 flake sweep)

- **Seen:** `script-supervisor.spec.ts` failed 2 runs in 8, waiting on a disabled **Log** button.
- **Cause:** the form was reset only when the save answered, wiping a next take already typed. A person logging takes quickly loses it the same way.
- **Fixed:** the form is cleared at once; a refused take comes back unless the next one has been started. Unit test `ScriptSupView.test.tsx`. No **Log** button failure seen in the runs after.
- **Still flaky, cause unknown:** the same spec sometimes saves a take without a typed field (T1's lines, T4's duration), neither next to a save in flight; and one run hung to its timeout.
- The sweep's other named specs (co-writing, offline merge, accessibility, admin support) passed the one time each ran under load; not repeated.

**Verified:** see the PR's Verified line.
