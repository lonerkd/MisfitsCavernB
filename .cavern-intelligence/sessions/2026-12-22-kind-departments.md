# 2026-12-22: a format names who answers each kind (brief Slice 5 leftover)

The departments that see a kind's unit gaps were one table in code (`KIND_DEPARTMENTS`). A format's kind line in Admin › Formats can now name them: `Guest [production, direction]: Who`. What the line names overrides the table; a kind with no brackets keeps it. An unknown department is refused with the list. They are stored with the kind (`project_formats.kinds`, jsonb), so no migration.

**Left:** the per-field split inside a kind.

**Verified:** new tests red before the change, then `lib/os`, `lib/brain`, `lib/formats`, studio tabs and admin tests (713 passed), typecheck, eslint on the touched files. In Chromium against the local stack, a format saved on Admin › Formats with `Guest [production, sound]: Who` stored both departments.
