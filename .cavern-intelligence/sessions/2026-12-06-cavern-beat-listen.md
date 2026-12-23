# The cave listens (2026-12-06)

- Spotify's audio-features and audio-analysis endpoints are closed to new apps (developer blog, 2024-11-27), so BACKLOG G4's source cannot be Spotify. The listening code (`capture.ts`, `audio.ts`) existed but nothing used it: `CavernVisualizer` passed 0 to the scene.
- A Listen button in the cave's corner shares a tab's or the screen's sound; the scene gets level, bass and a beat pulse, and a tempo tracker (`createTempoTracker`) sets the runner's pace 0.8 to 1.25. Silence or no share is a calm cave. Nothing is recorded or sent.
- Tests: tempo from steady beats, a scatter reads nothing, double-time folds, pace range.
- Not verified: a browser look and a real audio share (the cloud container has neither).
