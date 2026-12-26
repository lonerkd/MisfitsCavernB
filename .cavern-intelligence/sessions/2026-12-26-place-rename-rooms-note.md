# Session - 2026-12-26: a place rename names the rooms it leaves with no scenes (BACKLOG 3.18)

Renaming HOUSE to HOME moves every heading, but a room kept as its own record ("HOUSE - KITCHEN", perhaps with a permit) stays behind with no scenes, and the toast said nothing. `renameLocationRecord` now returns the rooms (`roomsLeftBehind`: records named under the old place, not look-alikes like HOUSEBOAT) and the editor's toast adds one sentence from `roomsNote`; nothing is deleted. No migration.

**Verified:** typecheck; `lib/film/rename-location.test.ts` (the rooms found, look-alikes left out, the sentence for none, one and several). Not run in a browser: the editor page change is two lines.
