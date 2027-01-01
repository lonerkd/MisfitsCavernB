# 2027-01-01: years and layers as columns on scenes (3.21)

Deduped: no open PR or migration on main touches `scenes.years` or a layer column; the reader already finds `Scene.years` and `Scene.frame` (`heading.ts`), and nothing stored them.

**Built:** migration `20270101234000_scene_years_and_layers.sql`, additive: `scenes.years integer[]` (at most 10) and `scenes.story_layer text` (at most 60), both nullable, no policy change (they ride the scenes row policies). `sync_script_scenes` is recreated from its latest body (`20261206000500`) with the two columns added to the insert, the conflict update and the change check; a plan without the keys writes null. `lib/studio/scene-sync.ts` sends them and counts a difference as a change. Types and `schema.fingerprint` regenerated. Not applied anywhere: the migrations thread applies it (staging, then production, then drift).

**Left:** nothing in the Studio reads the columns yet (filter or sort by era); that waits for the apply.

Verified: clean local `db:reset`, `npm run db:drift -- --update`, `db:types`; integration tests `scene-years-layers` (new: stored, replaced by a later sync, crew read, outsider sees nothing, layer over 60 refused), `scene-numbers` and `scene-index` (24 passed); unit `scene-sync` (17 passed); typecheck. No e2e update needed: a database column and a sync payload, no screen changes.
