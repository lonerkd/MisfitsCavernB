# Session - 2026-12-26: the theme scan finds the settings buttons by their words (BACKLOG 3.35)

After Settings moved onto the primitives its buttons read "Delete account…", "Copy" and "Make my calendar link", not the capitals the scan matched, so two settings states could not open in CI (the scan's diagnostics, #1738, listed the page's buttons). The three matches are now case-insensitive. **Still open:** the editor's Breakdown drawer: in CI the editor has no scene selected, so the Scene section's Breakdown header is not on the page; the next change selects a scene first.

**Verified:** `node --check`. The proof is this PR's own mobile-audit run (not a required check).
