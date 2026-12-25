# 2026-12-25: the pitch deck, pitch board and brief read with the project's context (BACKLOG 3.22)

Three callers parsed a script with no context, so a name a person had marked "not a character" came back in the pitch deck's
characters, and the brief's script facts ignored the cast. They now call `loadReadingContext` (`PitchDeck`, `PitchBoard` via
`getPitchMaterial`'s new `scriptId` / `scriptFormat`, `loadScriptFacts`). Left in 3.22: Spotify moods, the Cavern journey, version diff.
No migration. Test: `components/studio/PitchDeck.test.tsx` (a rejected name is dropped).

Also: `e2e/story-interview.spec.ts` now asserts the skeleton is in the database and still there after a reload (3.25's done-when:
"a scene skeleton that persists"). Run on the local stack with a production build: both story specs pass (21.7 s).
