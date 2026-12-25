# 2026-12-25: remove the two consistency rules no screen feeds

`scheduled-scene-cut` and `story-day-order` (and their inputs and tests) are out of `lib/scriptos/consistency-checks.ts`: the project screen feeds only cast and locations, and unused code stays out of main. They return with a screen that reads shoot days and story days.

Verified: typecheck, eslint, `vitest run lib/scriptos/consistency components/studio` (408 pass).
