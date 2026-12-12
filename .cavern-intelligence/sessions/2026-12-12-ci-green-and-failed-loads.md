# 2026-12-12 — CI on main green again, and failed loads stop looking like success

Owner Dec 12: "everything that's broken". Nightly review #1107 named CI on
`main` red after nearly every merge Dec 10–12, a stale handoff and duplicate
backlog numbers as its first findings. Each item was confirmed in the code
or the CI log before it was touched.

## Shipped in this PR
- **CI on main** (`checks` job, `npm run check-sessions`): the only failing
  step on `6ee8348` (run 48960121744) was the session-note check, which
  exempted `docs` and `chore(deps` commits but not Dependabot's
  `build(deps-dev)` bump (#1075). `scripts/check-sessions.js` now exempts
  `build(deps` too. Reproduced locally before (exit 1, one gap) and after
  (exit 0).
- **World editor no longer overwrites a world with an empty one**
  (`components/world/WorldEditor.tsx`). A failed load used to mark the world
  loaded, so the 800 ms autosave wrote the empty starting world over the
  real one. Now a failed load shows an error with Try again and never saves;
  opening the tab writes nothing (only a world that differs from what the
  database holds is saved); a refused save shows "Not saved" inline with
  Try again and one toast. Only the project's creator may write a world
  (`20261110000200_worlds.sql`), so `WorldView` passes `canEdit={isOwner}`
  and everyone else reads it (controls disabled, a line says so, Print
  still works). Tests: `components/world/WorldEditor.test.tsx`.
- **Projects page**: a failed list load showed "Start your first
  production". It now shows "Your projects didn't load" with the reason and
  Try again (`app/(suite)/projects/page.tsx`).
- **Crew**: a failed load of crew rights used to show everyone with no extra
  crafts and no overrides, which the owner could then "fix"; now the rights
  controls are hidden and a line with Try again says why (`CrewView.tsx`).
  The rights catalogue that failed to load showed a skeleton forever; now it
  says so with Try again (`CrewRights.tsx`).
- **Your Day**: marking an update read ignored the error; it now puts the
  update back to unread and toasts, the same as the bell (`YourDay.tsx`).
- **Docs**: STATE "Resume here" rewritten to `6ee8348` with the real open PRs
  and issues; the old item 1 and the long migration record moved to
  `STATE-history.md`; migrations line now through `20261212000100` (applied
  to production and staging 2026-12-12 09:54Z, read from both projects'
  migration lists); Known issues now name the red e2e (#1091) and smoke
  (#1099). Backlog duplicates renumbered: the two design-wave items that
  shared 3.65 and 3.66 with the audit and Studio IA are now 3.73 and 3.72 (3.71 went to Run D in #1141),
  each with a line saying its old number.

## Not done, left where it was
- The red scheduled e2e (#1091) and smoke (#1099): not reproduced; a cloud
  container cannot run e2e. They come before the backlog (RULES).
- The push drift run on `6ee8348` failed only because it ran a minute
  before `20261212000100` was applied; a `production-drift.yml` dispatch
  should be green (not dispatched from here).
- Nightly review P2/P3 items not in this PR: the nightly review job failure,
  the residue branches.
