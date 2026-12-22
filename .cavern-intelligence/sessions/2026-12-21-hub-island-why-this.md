# 2026-12-21: "Why this?" on the hub's island too (default A, as on Studio)

The hub's island (`HubIslandControls`) now follows each need's pill with a "Why this?" button that shows the same reason sentence as a toast (`whyLine`, the viewer's ownership as the hub sees it, previewing a role included). Offers (suggestions) get none. Reversible like the Studio one: `items.flatMap` back to `items.map`. See `2026-12-21-island-why-this.md`.

Verified: `tsc`, `components/projects/hub` unit tests (38 passed; the jumps now interleave the Why buttons, and a test pins that a Why button does not navigate), island-actions guard. Looked at in Chromium (production build, local stack): on a project's hub the island carries two "Why this?" buttons and pressing one shows "Read from the brief. Development: 0 of 13 answered — next: Genre … Anyone who can shape the project can act on it."

Left: the hub's breakdown offers (the hub carries no script text; ruled out).
