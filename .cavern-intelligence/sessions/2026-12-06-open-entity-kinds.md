# Open entity kinds (2026-12-06)

Project OS slice 5, first step. A project can keep things that are not scenes, characters, places or days: a podcast's episodes, guests and segments, a documentary's interviews and sources, anyone's ideas, and any kind the owner names (a game level, a recipe). Each is a row in `project_items` (`20261206000100`: `kind` slug, `label`, `fields` jsonb, `sort_order`) with an `entities` row under the same id, so it has a card, links and mentions like a scene. `entities_kind_check` became a slug pattern (only triggers write entities); `internal.entity_sync()` gained the table.

Design choices: one table for all open kinds (depth lives in `fields`, so no migration per kind); the pack's kinds are code (`lib/os/kinds.ts`) keyed by the project's format, the owner's own are `settings.kinds`; a custom kind cannot take a built-in name (it could dodge the `note` and `brand_rule` read rules); everyone who can open the project adds and edits (as links do), only the creator or a shaper removes; kind and project are immutable (column grants). Declared fields are typed on save (`cleanFields`); undeclared fields are kept as text.

UI: a Things panel on the Studio Overview (hidden from crew on a film project with nothing in it) and an Edit form on the card. The card's `EntityKind` is now a string with `kindName()`.

Verified: typecheck, lint, 215 unit tests (kinds, card, Things panel). Not verified: the migration against a database and the persona test `tests/integration/project-items.test.ts` (this sandbox blocks the Supabase container images, so `db:reset`, `db:types` and `db:drift --update` could not run; `database.types.ts` and `schema.fingerprint` were written by hand to the generator's format and the function hash computed from the migration, so CI's `database` job is the first real check), and a look in a browser for the same reason.

Left: declared fields for the owner's own kinds, item counts in `project_state` and the brain, a game pack, kinds as data in `project_formats`.
