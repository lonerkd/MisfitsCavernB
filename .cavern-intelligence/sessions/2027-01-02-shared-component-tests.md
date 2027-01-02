# 2027-01-02: component tests for the shared parts (pack 48's test half)

Ranked the shared components and Studio parts by how many screens import them and whether any test covers them. Uncovered and widely used: `ProgressBar`, `EmptyState` (47 importers), `Skeleton` and its list and text forms, the Studio's `ui.tsx` parts (46), `TabHeader`, `ReadOnlyNote` (24) and `CraftPicker` (13). Each is now tested on behaviour: values clamped and read to assistive tech, the empty and loading states naming themselves, Retry only when it can act, the picker's search, Enter, Escape, focus return and clear choice. `Select` and `Textarea` were already covered in `primitives.test.tsx`. No app code changed.

Verified: the three new test files pass (21 tests); typecheck clean. No UI change.
Left: `StudioContext` (117 importers) needs a provider harness, so it is its own slice; `StudioSections` (9). Also noted in 3.75: `ThingsPanel` loading waits on `ListStatus`.
