# Session - 2026-12-26: the census counts em dashes in the UI (BACKLOG 3.89)

`emDashesInUi` in `scripts/design-census.mjs` counts the lines of `app/` and `components/` TSX that hold an em dash and are not comments or logs: 326 today, a ceiling that only moves down (copy rule 2, design-language.md). It counts lines, so it is a ratchet and not a list; `rg "—" components app` finds them. No migration.

**Verified:** `scripts/design-census.test.mjs` (a fixture line counts, a comment line does not); the committed census is regenerated.
