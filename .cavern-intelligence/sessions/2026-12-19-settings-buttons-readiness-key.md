# 2026-12-19 — Settings buttons speak like the rest; the readiness dots get a key

From the owner's own-account design pass (Dec 12): of its twelve findings, these two were still open on main `895874d` and not owned by another thread. The rest were fixed by #1155 (one Studio accent, flat header), #1175/#1188 (one Next slot), the Studio tab-strip fade, the portfolio's repeat folding, or sit with the editor and speed threads.

**Settings.** The Account, Workspace, Data and Sessions controls were hand-styled inline buttons with typed-in capitals (UPDATE, CHANGE, EDIT PROFILE, EDIT/CLOSE, EXPORT, SIGN OUT, SIGN OUT ALL, OPEN ADMIN), and the footer read THE CAVERN, PRIVACY, TERMS. Every other surface is sentence case through `components/ui/Button`. They now use `Button` (`sm`; primary for Update and Change, quiet for the rest, danger for Sign out all), with its spinner in place of the "…" label; `btnStyle` and `ghostBtn` are gone. Two e2e locators follow the new names (`admin-actions`, `your-data`).

**Production › Readiness.** Each scene row shows seven dots whose meaning lived only in a hover title. A key now sits once above the list: the seven checks in the order the dots run, and what done / to do / not needed look like. The order comes from `READINESS_CHECKS` in `lib/studio/readiness.ts`, and a test pins it to what `sceneReadiness` returns, so the key cannot drift from the rows. On a phone the dots are hidden already, so the key hides too.

Verified: see the PR's Verified line.
