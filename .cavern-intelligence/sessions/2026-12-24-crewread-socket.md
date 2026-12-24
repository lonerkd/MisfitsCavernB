# 2026-12-24: `main` red on a test that opened a real socket

- CI `checks` on `0f49486` failed with every test passing: one uncaught `TypeError` from a WebSocket, raised while `crewRead.test.tsx` ran.
- `CrewView` subscribes to linked records since #1432; the test did not mock it, so five cases opened a real Realtime socket.
- Mocked, and the file now fails if any case opens a socket.

**Verified:** see the PR's Verified line.
