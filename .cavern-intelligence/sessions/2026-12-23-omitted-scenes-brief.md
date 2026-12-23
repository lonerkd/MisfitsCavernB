# 2026-12-23: a cut scene leaves the Brief's figures too (BACKLOG 3.63)

`project_context` still counted omitted scenes (cut from a locked script), so the Brief's scene, exterior, location and reference figures could exceed the Path's. `20261223120000` adds `not s.omitted`; nothing else in the function changed. Closes the gap #1404 named and the P2 in nightly review #1405.

**To do after merge:** apply the file to production then staging, then the drift check (`database-and-security.md` §3). `20261221120000` and `20261222120000` were already waiting.

**Verified:** see the PR's Verified line.
