# Session - 2026-12-25: the theme scan's click surfaces, finished (BACKLOG 3.35, closed)

`scripts/theme-scan.mjs --states` now opens the project switcher, Library's Add link, Story's New beat, the editor's More and New menus, its Share dialog and its Breakdown and References drawers, and the settings' "Link copied" toast (the demo account's calendar link, made if missing: local stack only, the script refuses any other host; clipboard permission is granted to the page).

**Found and fixed:** a beat's title took the beat's own colour as text (amber 1.84:1 and teal 2.75:1 on Paper), now `var(--fg)` with the colour kept on the card's border; the project switcher's "All →" was the accent at 70% (2.97:1) and "ACTIVE" took the project colour (1.47:1), now `var(--accent)` and `var(--fg-muted)`.

**Verified:** a production build against the local stack; 29 states in Paper and Misfit on desktop and 13 on a phone read clean (every text 3:1 or better); Slate on desktop below. The error toasts were not triggered (each needs a failing write); that is the one thing the scan does not open.
