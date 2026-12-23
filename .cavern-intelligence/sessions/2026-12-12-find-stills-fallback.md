# 2026-12-12 — Find stills falls back to the plain title

BACKLOG 3.66 follow-up to #1146. Seen on production the same day: Find stills for Blade Runner 2049 searched `"Blade Runner 2049 2017 film still"` and found nothing, because openly licensed stills of a recent film are rare. No migration.

## What changed

- `stillsQueries` (`lib/references/films.ts`, unit-tested) gives the searches Find stills tries, narrowest first: `"<title> <year> film still"`, then `"<title> film"`, then the plain title, without repeats.
- `FindReferences` runs them in turn and stops at the first that finds anything; the search box shows the words that worked, so the person can see and change them. A typed Images search still runs once, as typed.

## Verified

`npm run build` passes; `npx tsc --noEmit` clean; `npx eslint` on the three files clean; `npx vitest run lib/references components/studio` 43 files, 303 tests passed. Not looked at in a browser: the image search site is unreachable from this container and Find is not on a preview without signing in. Not verified: which of the three searches finds stills for a given film on the live site.
