// A project's own switches on its path (Project OS slice 2, BACKLOG 3.63): milestones and needs this project does not use.
// Kept on the project (`settings.path`, owner only), read defensively. The admin's rules stay global; this only turns
// things off for one project, over the format's own skips, so it never touches the shared rule state. Pure.

import type { FormatRules } from './phases';
import type { NeedReader } from './rules/needs';

export interface ProjectPath {
  skip_milestones: string[];
  /** Need reader names (`scenes.shots`) and added need ids (`added-…`). */
  skip_needs: string[];
}

export const NO_PROJECT_PATH: ProjectPath = { skip_milestones: [], skip_needs: [] };

const ID = /^[a-z0-9][a-z0-9._-]{0,60}$/;
const ids = (raw: unknown): string[] => (Array.isArray(raw) ? [...new Set(raw.filter((v): v is string => typeof v === 'string' && ID.test(v)))].slice(0, 100) : []);

export function toProjectPath(raw: unknown): ProjectPath {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return { skip_milestones: ids(o.skip_milestones), skip_needs: ids(o.skip_needs) };
}

/** The format's rules with the project's skipped milestones added. With none, they come back as they were. */
export function withProjectPath(base: FormatRules | null, p: ProjectPath): FormatRules | null {
  if (!p.skip_milestones.length) return base;
  const rules: FormatRules = base ?? { phase_labels: {}, skip_phases: [], skip_milestones: [], approval_gates: [] };
  return { ...rules, skip_milestones: [...new Set([...rules.skip_milestones, ...p.skip_milestones])] };
}

/** The switches after the owner turns one milestone or need off (or back on). */
export function setPathSkip(p: ProjectPath, list: keyof ProjectPath, id: string, skipped: boolean): ProjectPath {
  const rest = p[list].filter((v) => v !== id);
  return { ...p, [list]: skipped ? [...rest, id] : rest };
}

/** What each shipped need is about, as the switch says it (the rule's own label is an area: two are called "Breakdown"). */
export const NEED_TITLES: Record<NeedReader, string> = {
  'scenes.location': 'Scenes with no location',
  'scenes.cast': 'Characters not cast',
  'scenes.breakdown': 'Scenes not broken down',
  'scenes.elements': 'Breakdown elements not sorted out',
  'scenes.shots': 'Scenes with no shots',
  'scenes.date-days': 'Shoot days with no date',
  'scenes.date-unscheduled': 'Scenes not on the schedule',
  'casting.decide': 'Candidates waiting for a decision',
  'paperwork.gaps': 'Missing paperwork',
  'paperwork.signing': 'Signatures outstanding',
  'budget.unestimated': 'Budget lines with no estimate',
  'budget.timesheets': 'Timesheets waiting',
  'budget.approve': 'Budget waiting for approval',
  'brief.open': 'Open brief questions',
  'units.answers': 'Unanswered things (episodes, spots)',
  'guide.behind': 'Guide steps left behind',
  'staffing.crafts': 'Crafts nobody holds',
  'staffing.posts': 'Open posts with no candidates',
};
