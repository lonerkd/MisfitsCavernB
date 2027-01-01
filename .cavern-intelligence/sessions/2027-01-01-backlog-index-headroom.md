# 2027-01-01 — Backlog index headroom

Main's generated `BACKLOG.md` was 32,659 bytes against the 32,768 bound, so any PR that added a line failed `checks`. Shortened three finished-work entries in `backlog-detail.md` (Characters and the table read, Read against the code, Security settings): open asks kept, done narrative cut. The index is now about 31.5 KB, roughly 1.2 KB of headroom. No code or schema change.

Verified: `npm run sync-intel` regenerated the index; `scripts/backlog-index.test.mjs` passes (2 tests).
