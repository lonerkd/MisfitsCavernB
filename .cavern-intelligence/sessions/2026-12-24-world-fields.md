# 2026-12-24: the world editor's fields use the shared Input (BACKLOG 3.73)

- Seven fields, no visible change at rest, focused or disabled, desktop and phone. New `e2e/world-fields.spec.ts` types, saves and reloads them.
- A raw input in a flex row counts its own padding and border outside the flex share; the Input wrapper has none. Two fields sharing a row unevenly need that width as the wrapper's flex basis.

**Verified:** see the PR's Verified line.
