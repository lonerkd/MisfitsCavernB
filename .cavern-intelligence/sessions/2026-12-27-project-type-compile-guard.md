# 2026-12-27: `Project` no longer declares `type`

#1842 fixed the item editor's card, so the last `project.type` read is gone. `type?: string` is removed from `Project` in `lib/os/types.ts` (a loaded project carries `project_type`), so `project.type` is now a compile error, and the source-scan guard in `lib/ci/project-type-read.test.ts` no longer skips `EntityCard`. `EntityCard` reads `project.project_type` alone.
