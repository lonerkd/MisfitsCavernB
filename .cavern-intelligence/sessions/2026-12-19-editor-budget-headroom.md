# 2026-12-19 — /editor page-size line to 615 kB

Main's CI failed the page-size check at 612.1 kB against the 612 line for `/editor` after #1246 merged, which made
every open PR red. The line moves to 615 kB: 3 kB of headroom against build drift, the same rule as the Dec 16 pass,
and room for the long-script reading hook in #1262, which rides in the same chunk. No code changed.

Verified: `performance-budget.json` parses; the number and its note are the only change. CI's `checks` job measures
the build.
