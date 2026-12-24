# 2026-12-24: .fdx import, forced page breaks (BACKLOG 3.56)

- A paragraph with `StartsNewPage="Yes"` was imported with the break lost. `lib/scriptos/import.ts` now writes `===` before it, and above the cue when it falls inside a speech. `e2e/editor-fdx-import.spec.ts` failed first, then passed.
- Left: the FDX export writes a script's `===` as action text, not as `StartsNewPage`. Our own round trip keeps it; Final Draft shows the characters.
- No file from Final Draft itself was available.

**Verified:** see the PR's Verified line.
