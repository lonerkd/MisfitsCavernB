# 2026-12-24: the find-and-replace flake is closed by #1502

#1502 moved two capture-phase `input` listeners (the island's and the custom cursor's) to the bubble phase; React no longer flushes a waiting render before reading the field, so a controlled input stops getting its old value back. That was the find bar's lost field (`sessions/2026-12-24-e2e-triage-find-bar-fields.md`).

On `main` at `5b7783d7` (production build, local stack, unique account names): `editor-find-cast.spec.ts` "find & replace" **16 of 16** at 4 workers (it failed 2 to 4 of 16 before), and the whole file 4 of 4. No spec change. The BACKLOG 3.33 finding is removed; 3.78 records it. Still open: `island-call` (draft #1496), the `real-data` promos (#1374).

Verified: the reruns above on a local Supabase stack with a production build of `main`. Notes only, no screen.
