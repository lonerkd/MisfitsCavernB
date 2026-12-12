# 2026-12-12 — Rooms of one place are one location, the rooms its sets

**Owner call (2026-12-12):** rooms of one place, like a house's kitchen and bedroom, become one location with the rooms as sets. Found by the walk as an owner: a script of about forty scenes listed well over a hundred places, one per room or town suffix.

**What changed**
- Migration `20261212200000_rooms_as_sets.sql`: `scenes_link_place_and_day` links a scene to its place, the part before the first " - " ("HOUSE - KITCHEN" → HOUSE), making the record if missing; a record named for the whole text still wins (a room someone kept as its own place). `project_locations_link_scenes` picks up the place's rooms. Backfill: scenes on a room record nobody touched (no address, contact, notes, cost, coordinates, time zone, status or permit change, no document, no link) move to the place's record, and that empty room record is removed. Scene text is unchanged. Fingerprint body hashes updated by hand (computed from the `pg_get_functiondef` form, checked against the old hashes first).
- `lib/studio/locations.ts`: `placeLabel`, `placeName`, `setWithin`; `locationRows` files rooms under the place and lists its `sets`. `lib/film/places.ts`: unlinked scenes fall back to the place; `placeWithSet` for a line that names the room (the crew call sheet's scene lines).
- The stripboard (company moves) and the proposed schedule group by place, so rooms of one place shoot together and a move between rooms is not a company move. Readiness and the brain's location needs fall back to the place.
- Locations shows "3 sets: Kitchen, Bedroom, Hall" on a place.

**Verified:** typecheck, unit tests (new: place/set reading, rows, the proposal, the company move). Not run here: the migration and `tests/integration/rooms-as-sets.test.ts` (no Docker in a cloud container; CI's `database` job runs both).

**Not done:** a town suffix ("DOCK OFFICE - HARBOR TOWN") also reads as a set of the first part; the world view already keeps the town. Rooms kept as their own records stay separate until someone renames them into the place.
