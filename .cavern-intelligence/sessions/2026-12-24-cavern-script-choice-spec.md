# 2026-12-24: the Cavern's script choice has a browser test (BACKLOG 3.56)

- Added one case to `e2e/cavern.spec.ts` (#1448): a project's two scripts are offered on `/cavern` and the pick stays after a reload.
- The backlog said neither the chooser nor a `/cavern` spec existed; both did. The line is corrected.
- **Pitfall:** `npx playwright test cavern` matches the folder name `MisfitsCavernB` and runs the whole suite; name the file (`e2e/cavern.spec`).

**Verified:** see the PR's Verified line.
