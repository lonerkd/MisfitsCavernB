# 2026-12-24: the editor suggests a hyphenated place whole (BACKLOG 3.65)

- `suggestionsAt` cut a known heading at its first "-": "INT. DRIVE-IN - NIGHT" offered "DRIVE". It also left the prefix on an `INT./EXT.` or `I/E` heading's place.
- It now reads the place as `slugPlace` does (the rename already did).
- The backlog line said the autocomplete offered whole texts; it did not, and the line is corrected. Still left: no suggestions while typing after an `INT./EXT.` prefix.

**Verified:** see the PR's Verified line.
