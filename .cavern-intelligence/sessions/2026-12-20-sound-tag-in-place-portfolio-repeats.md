# 2026-12-20 — Sound S3 tag in place, repeat rule on the public person page (3.58)

- **S3:** Find's "Already in this project" list gets a scene picker per saved song. It writes with `moveAudioRefScene` (conditional: it never overwrites a newer tag, and says so). Unit-tested in jsdom.
- **D1 leftover:** `withoutRepeats` in `lib/portfolio/curation.ts`, used on `/u/<handle>`; order is the database's (pins first), a later copy with a picture replaces an earlier one without.
- **Read, not built:** P2 is already the Story tab's sections; Dialogue and Consistency have no definition (see backlog). Jobs, Game: nothing open besides G4's browser look, which needs shared audio and a Chromium tab capture, not possible headless here.

Verified: `tsc`, `eslint`, unit tests (audio, curation). Not looked at in a browser: S3 needs Spotify search results, which the local stack cannot supply; the picker is covered by jsdom tests only.
