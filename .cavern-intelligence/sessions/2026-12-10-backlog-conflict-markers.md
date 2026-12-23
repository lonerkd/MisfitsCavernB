# 2026-12-10 — backlog-detail conflict markers removed

`backlog-detail.md` on main carried literal merge-conflict markers around item 3.18
(`<<<<<<< ours` / `=======` / `>>>>>>> theirs`), left by an earlier session's merge.

The two sides were identical except one paragraph: "ours" records locked-pages slice 2 as built
(2026-12-07, `lib/scriptos/locked-pages.ts`, printed call sheet/sides/crew page showing the locked
scene number, FDX note, revision read order), while "theirs" still listed slice 2 as left to do.
`lib/scriptos/locked-pages.ts` and its test exist on main, so "ours" matches verified repo state
and is kept whole; the stale side and all markers are removed. No other content changed.
