# 2026-12-24: scene headings carved in the cave's rock (BACKLOG 3.43)

- **Built:** with a project's journey running, each scene's heading is cut into the floor's face where its section begins
  (`journeyCarvings` in `lib/cavern/journey.ts`, drawn by `components/shell/cavernScene.ts`), and listed for screen readers.
- **Found and fixed:** two shadows gave the canvas `var(--scrim-rgb)`. A browser throws on that, so every frame stopped at the
  traveller's shadow: no figure, and the loop never scheduled again. A unit test and the `/cavern` spec now catch it.
- The ceiling was tried first; the framing rock in front covers it.

**Verified:** see the PR's Verified line. Not verified: a real Spotify song driving the journey (needs Premium).
