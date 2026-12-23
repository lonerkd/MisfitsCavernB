// The projects board: how far each project's phase has come, sorting and
// search. Pure — the page supplies the rows.

import { computeProgress, type ProjectSignals } from './progress';
import { lifecycleOf } from './lifecycle';
import { PHASES, PHASE_STATUS, phasesFor, type Phase } from './phases';

const localDay = (d = new Date()): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export interface Readiness {
  phaseLabel: string;
  /** Lifecycle stage (Spark/Shaping/Writing/…), null when unphased. Batch signals may lack brief answers, so a card can read one stage behind the hub for an answers-only project. */
  stageLabel: string | null;
  done: number;
  total: number;
  next: string | null;
  /** Milestones done across every phase, 0–1 — for sorting by how far along. */
  overall: number;
}

/**
 * `phase` is the phase a card sits in when it differs from the status its
 * signals were fetched with (a card just moved); the signals are not changed.
 */
export function readinessOf(s: ProjectSignals | undefined | null, phase?: Phase): Readiness | null {
  if (!s) return null;
  const p = computeProgress(phase ? { ...s, status: PHASE_STATUS[phase] } : s);
  // No phases (a Notes project): nothing to measure.
  if (!p.phased) return null;
  return {
    phaseLabel: p.current.label,
    stageLabel: lifecycleOf(s, p, localDay())?.stageLabel ?? null,
    done: p.current.done,
    total: p.current.total,
    next: p.nextSteps[0]?.label ?? null,
    overall: p.totals.total ? p.totals.done / p.totals.total : 0,
  };
}

/**
 * Why a card cannot move to a phase, or null when it can: a format with no phases (Notes) has nowhere to move, and a format that skips
 * a phase (the phases are the format's own) has no such phase to be in. Unknown signals refuse nothing.
 */
export function moveRefusal(s: ProjectSignals | undefined | null, to: Phase): string | null {
  const format = s?.format;
  if (!format) return null;
  const name = s.project_type ?? 'This kind of';
  if (format.phased === false) return `A ${name} project has no phases, so it does not move between them.`;
  if (phasesFor(format).some((p) => p.id === to)) return null;
  return `A ${name} project has no ${PHASES.find((p) => p.id === to)?.label ?? to} phase.`;
}

/** The progress bar's width, a whole 0–100; null when there is nothing to measure (no milestones, or a bad total). */
export function percentOf(r: Pick<Readiness, 'done' | 'total'> | null | undefined): number | null {
  if (!r || !Number.isFinite(r.total) || r.total <= 0) return null;
  const done = Number.isFinite(r.done) ? r.done : 0;
  return Math.round(Math.min(1, Math.max(0, done / r.total)) * 100);
}

export interface BoardCard {
  title: string;
  description: string;
  type: string;
  team: string[];
  createdAt: string;
  updatedAt: string;
  deadline: string | null;
  readiness: Readiness | null;
}

export type SortKey = 'updated' | 'created' | 'title' | 'deadline' | 'progress';

export const SORTS: { id: SortKey; label: string }[] = [
  { id: 'updated', label: 'Recently active' },
  { id: 'created', label: 'Newest' },
  { id: 'title', label: 'Title A–Z' },
  { id: 'deadline', label: 'Nearest end date' },
  { id: 'progress', label: 'Furthest along' },
];

export function sortProjects<T extends BoardCard>(list: T[], by: SortKey): T[] {
  const out = [...list];
  const time = (d: string | null) => (d ? Date.parse(d) : Number.POSITIVE_INFINITY);
  switch (by) {
    case 'updated': return out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    case 'created': return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    case 'title': return out.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
    case 'deadline': return out.sort((a, b) => time(a.deadline) - time(b.deadline));
    case 'progress': return out.sort((a, b) => (b.readiness?.overall ?? 0) - (a.readiness?.overall ?? 0));
  }
}

/** Every word of the query appears in the title, logline, format or a teammate's name. */
export function matchesQuery(p: BoardCard, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = `${p.title}\n${p.description}\n${p.type}\n${p.team.join(' ')}`.toLowerCase();
  return words.every((w) => hay.includes(w));
}
