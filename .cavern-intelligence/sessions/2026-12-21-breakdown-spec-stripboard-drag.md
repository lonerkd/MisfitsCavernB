# 2026-12-21: the breakdown spec's stripboard drag no longer flakes on a cold server

- **Symptom:** `e2e/breakdown.spec.ts` failed its stripboard step ("scene 2 never reached day 2") and passed on retry (CI run 50629523610, and 3 of 3 local tries earlier).
- **Evidence for the cause:** locally, on a production build, the first run after `next start` failed twice (2 of 2 cold starts: once at the drag, once in setup), and every warm repeat passed (4 of 4 and 2 of 2). A cold server renders the strips before their drag handlers are attached, so a drag that lands then does nothing. The app code already guards the fast-drag case (`dragIdRef`, a cancelled `dragover`); I found no app defect.
- **Fix (spec only):** the drag is repeated until the scene's `shoot_day` is 2 (`toPass`, 30 s); a drag that worked is not repeated, and every assertion after it is unchanged. After it: 5 of 5 passed across two cold starts (3 + 2).
- **Unproved:** the setup failure (`projects` insert returned no row) was seen once and not reproduced; I did not find its cause.
- **StripboardView on the shared blocks:** not done. Its board (draggable strips, per-day capacity, day-of-days table, undo) has no list, strip or sheet the eight blocks fit without changing how it looks; adopting them would be churn. Left in 3.75.
