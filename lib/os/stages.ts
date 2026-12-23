// A project's own say over its stages, on top of its format's: skip a middle phase it does not have (a one-person edit has no
// pre-production), or call a phase what the crew calls it. Kept on the project (`settings.stages`, owner only), read defensively, and
// merged over the format's rules, so every surface that reads the format sees the project's own path. Pure.

import { PHASES, toFormatRules, type FormatRules, type Phase } from './phases';

export interface StageOverrides {
  /** Middle phases this project skips, on top of the format's (the first and last phase are always there). */
  skip_phases: Phase[];
  /** What this project calls a phase, over the format's name for it. */
  phase_labels: Partial<Record<Phase, { label: string; abbr: string }>>;
}

export const NO_STAGE_OVERRIDES: StageOverrides = { skip_phases: [], phase_labels: {} };

/** The phases a project may skip: all but the first and the last. */
export const SKIPPABLE: readonly Phase[] = PHASES.filter((p) => p.id !== 'development' && p.id !== 'delivery').map((p) => p.id);

/** Anything malformed is ignored; it reads through the same tolerant reader as a format's rules. */
export function toStageOverrides(raw: unknown): StageOverrides {
  const r = toFormatRules(raw);
  return r ? { skip_phases: r.skip_phases, phase_labels: r.phase_labels } : NO_STAGE_OVERRIDES;
}

export function hasOverrides(o: StageOverrides): boolean {
  return o.skip_phases.length > 0 || Object.keys(o.phase_labels).length > 0;
}

/** The format's rules with the project's own stages laid over them. With none, the format's rules come back as they were. */
export function withStageOverrides(base: FormatRules | null, o: StageOverrides): FormatRules | null {
  if (!hasOverrides(o)) return base;
  const rules: FormatRules = base ?? { phase_labels: {}, skip_phases: [], skip_milestones: [], approval_gates: [] };
  return {
    ...rules,
    skip_phases: [...new Set([...rules.skip_phases, ...o.skip_phases])],
    phase_labels: { ...rules.phase_labels, ...o.phase_labels },
  };
}

/** The overrides after the owner ticks a phase as skipped (or not). */
export function setSkipped(o: StageOverrides, phase: Phase, skipped: boolean): StageOverrides {
  if (!SKIPPABLE.includes(phase)) return o;
  const rest = o.skip_phases.filter((p) => p !== phase);
  return { ...o, skip_phases: skipped ? [...rest, phase] : rest };
}

/** The overrides after the owner renames a phase; an empty name goes back to the format's. */
export function setLabel(o: StageOverrides, phase: Phase, label: string): StageOverrides {
  const name = label.trim().slice(0, 30);
  const { [phase]: _drop, ...rest } = o.phase_labels;
  void _drop;
  return { ...o, phase_labels: name ? { ...rest, [phase]: { label: name, abbr: name.slice(0, 5).toUpperCase() } } : rest };
}
