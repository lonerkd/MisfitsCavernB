# 2026-12-29 — the Studio's content clears the island

Island audit, first finding: pages each reserve room for the island by hand (`--taskbar-height` in about 15 stylesheets); the Studio used a fixed 96 px (48 px with the left rail), so a scaled-up island covered the last rows. `.content` now pads by `--taskbar-height` + 32 px in both layouts. Also noted, not changed: the open deck covers content by design (the resting reserve keeps pages from reflowing); the PR #1887 hold key is now momentary with Alt as default.

Verified: vitest lib/os and the Studio page tests. Not looked at in a browser.
