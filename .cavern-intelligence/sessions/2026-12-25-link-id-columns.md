# 2026-12-25: scene and character ids beside the text (BACKLOG 3.79, M1)

Migration `20261226200000` (renamed from `20261225100000`, which the finishing-path migration already held): `character_arcs.scene_id`, `project_beats.linked_scene_id`, `jobs.character_id`, each kept inside
the record's own project by a composite key, plus a CHECK because a composite key is not checked when `jobs.project_id` is
null. Backfill links exact single matches only; it bumps `updated_at` on the rows it links. Triggers drop an id when the text is edited away from it. No app code writes the columns
yet: it goes in after the migration is applied, or production would break between merge and apply.

**Verified:** see the PR's Verified line.
