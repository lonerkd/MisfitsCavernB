# 2026-12-21: the island spec re-hovers the deck before checking its apps

- **Symptom:** `island.spec.ts` once failed (run 50638678665): the "Home" link was not visible in the island within 10 s. The deck shows 2 apps at rest and 6 under a hovering mouse.
- **Cause: a hypothesis, not proved.** The pointer was off the deck on a slow run, so the window had closed. I did not reproduce it.
- **Change (spec only):** each app check re-hovers the deck inside a `toPass` and asserts the same visibility.
- **Verified:** typecheck and the unit suite run; the spec was not run locally (no stack up this session). The 24 px icons of the themes flake are still unfound; not in `components/progress`.
