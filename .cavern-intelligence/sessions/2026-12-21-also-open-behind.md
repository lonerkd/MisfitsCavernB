# 2026-12-21: the Next press no longer names an earlier phase's brief

3.83 left: while a project is in Production the Next press's "Also open" still read "Development: 0 of 7 answered". `firstNeedAhead` (`lib/brain/ahead.ts`) skips a brief need (`brief:<phase>`) for a phase the project has already left when choosing the brain's also-open line; that need stays in the brief room and the Path, and the "Still open behind you" line is unchanged. Wired in `app/(suite)/projects/[id]/page.tsx`. Test: `lib/brain/ahead.test.ts`.

Verified: `tsc`, eslint on the three files, vitest `lib/brain` and the project page tests. No layout change: only which need is passed in, covered by the unit test.
