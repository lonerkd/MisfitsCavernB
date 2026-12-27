# 2026-12-26 — The sound library's filters on the shared Select and Input (3.73)

`components/audio/SoundLibrary.tsx`: the search box and the Kind, Role and Scene filters (one raw input, three raw selects sharing a private class string) now use the shared `Input` and `Select` at the small size; the private `select` class is gone. `components/audio/SoundLibrary.test.tsx` (8 tests) still passes. `e2e/sound-desktop.spec.ts` now asserts the search box and the three comboboxes on the Library room; the desktop and phone Sound specs pass on the local stack (8 passed), and the filter row was looked at: one even row, the search field filling the space beside three compact selects.

Main's BACKLOG.md index had grown to 32,899 bytes, over the 32 KB cap `scripts/backlog-index.test.mjs` enforces (it failed this branch's pre-push run on a clean main). The 2026-12-19 security-settings bullet in section 1 loses three explanatory parentheticals (32,687 bytes now); no decision text changed.
