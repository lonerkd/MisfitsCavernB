# 2026-12-25: the Studio's script picker names a branch (4.12)

`useProjectScripts` reads `branch_of`; the Scenes tab's script picker shows "Title · branch of “Source”" through `scriptPickerLabel` (`lib/studio/script-picker.ts`, unit-tested). Scripts with no source in the list read as before. No migration.

Verified: `vitest run lib/studio/script-picker components/studio/tabs/ScenesTab` (4 pass), typecheck, eslint. Not verified: a person looking at the picker on a project with a branch in a browser.
