# 2026-12-20 — Game G4: beat sync proven on synthetic audio

The listening code was built on 2026-12-06 and tested piece by piece (`audio.test.ts`). `lib/cavern/beat-sync.test.ts` runs the whole chain the cave's frame loop runs: a kick train as an analyser's byte spectrum at 60 frames a second (a decaying low-end burst per beat over a quiet pad) → `levelsOf` → `createBeatTracker` → `createTempoTracker` → `paceForTempo`. Results: 90, 120 and 140 BPM each read within 4 BPM and give a pace inside 0.8–1.25 matching the true tempo's pace; a steady drone gives no beats, no tempo and the cave's own pace of 1. No production code changed.

Verified: the new test (4 cases) passes; tsc and eslint clean. Not verified: a real shared tab's audio in desktop Chrome or Edge (`getDisplayMedia`), which only a person at a screen can check; the backlog says so.
