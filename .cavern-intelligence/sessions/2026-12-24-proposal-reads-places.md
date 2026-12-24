# 2026-12-24: the proposed first board reads places as the board does (BACKLOG 3.65)

- Left open by `2026-12-12-rooms-as-sets.md`: `proposeBoard` grouped by the heading's text, so a room kept as its own location was folded into its house there, though the board kept it apart.
- `proposeBoard` now takes the board's `placeResolver`; passed from the stripboard, the project hub and the island (`assembly.strip.placeOf`). A linked scene also follows a renamed place.

**Verified:** see the PR's Verified line.
