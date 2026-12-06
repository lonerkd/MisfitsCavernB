# A project's own stages (2026-12-06)

Slice 4 (packs), first step: stages adapt per project. `lib/os/stages.ts` reads `settings.stages` (skipped middle phases, phase names; the first and last phase can never be skipped) and lays it over the format's rules; `readSignals` does the merge, so every surface that reads `signals.format` sees the project's own path. No migration: the settings column is read with one extra request per project, shared and cached like the state read, and a failed read falls back to the format's stages. The owner sets it under Settings › Phases for this project (`ProductionManager`).

Left in slice 4: packs that compose (a feature with a companion podcast), entity kinds per pack (slice 5), a pack editor for admins. A skipped phase's milestones fold into the phase before it, as for a format's skipped phase.
