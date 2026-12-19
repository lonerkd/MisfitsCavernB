# 2026-12-19 — The island lets go when the place changes, query included

The live walkthrough after #1244 found the island behind after Back or a
search pick, and an outline on every Studio tab clicked.

**Cause:** the island put itself away, and let go of the selected thing, only
when the path changed. The Studio's tabs, Back and Forward between them, and a
search result inside the same tool move the query and keep the path, so the
selected tab stayed selected: the island kept its name and controls after Back.
The outlines were the pre-#1244 bug (production was still on #1254 when the
walk ran, behind Vercel's daily deploy limit); #1244's release fixes them, and
this change also lets go of a tab once its click has moved the address.

**Fix:** `components/shell/EcosystemTaskbar.tsx` keys the put-away and the
`clearPin` on `place` (path and query together). Source test in
`components/island/island-map-fit.test.ts`.

**Verified:** typecheck, lint, the island and OS unit tests, build and budget.
Not verified: a real phone and a browser walk (no local stack here).
