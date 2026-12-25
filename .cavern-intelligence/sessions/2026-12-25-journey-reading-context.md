# 2026-12-25: the Cavern journey's fireflies read with the project's context (BACKLOG 3.22)

`journeyFromScenes` takes an optional reading context and `useJourney` loads it with `loadReadingContext`, so a name a person marked
"not a character" is no longer a firefly. Left in 3.22: Spotify moods and version diff (they parse for scene moods and counts,
which the context barely changes; not worth moving yet). Tests: `lib/cavern/journey.test.ts` (a rejected name drops out),
`useJourney.test.tsx` mocks the loader. typecheck clean; `lib/cavern` 85 tests pass.
