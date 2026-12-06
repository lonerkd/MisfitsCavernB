# Packs compose, and the pack editor (2026-12-06)

Slice 4 (packs), second step. No migration: `project_formats` already holds everything, and `settings.packs` rides the existing `patch_project_settings`.

- **Composition** (`lib/os/packs.ts`): a project has its main format and up to three companions (`settings.packs`, owner only, Settings › Phases › "Also is"). The path is the union of the packs' work: a phase is skipped only when every pack skips it, a milestone is dropped only when every pack drops it, the main format names the phases (a companion names one only to bring back a phase the main format skips). Approval gates stay the main format's alone, because the database enforces them from the project's own format. `readSignals` composes the companions' rules under the project's own stage overrides, so every reader of `signals.format` sees it; a companion that cannot be read or no longer exists is left out.
- **The pack editor** (Admin › Formats): a format can be edited after it is made (its name stays, projects point at it): blurb, icon, script format, what its phases are called, skipped phases, the milestones that do not apply (`PACK_MILESTONES`, from the milestone rules), approval gates, and whether it has phases at all. `checkFormat` says what is wrong in words; `e2e/admin-formats.spec.ts` covers the edit (needs the local stack, not run here).

Verified: typecheck, eslint on the touched files, the unit tests for `lib`, `components/projects` and `components/progress` (3,868 passed), a wiring test that `readSignals` composes. Not looked at in a browser; the e2e edit step is added but not run here.

Left in slice 4: entity kinds per pack (slice 5), approval gates that follow companions (a migration to `advance_phase`'s check).
