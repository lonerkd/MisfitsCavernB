// The brain's needs as rules (Project OS slice 2, BACKLOG 3.63). A need names
// things ("Cast MAYA and LEO, 4 scenes blocked"), which a counting language
// cannot do well, so the finding stays a small named reader in code
// (lib/brain/needs.ts) and the rule around it is data: which reader, what the
// surfaces call it, who acts on it, where it is fixed, and whether it is on.
// Admins will edit these same shapes (the Path's rules table, a later step);
// a new reader is a code change, because it is a new read of the project.

import type { Place } from '../progress';

/** The readers in lib/brain/needs.ts, by name. */
export const NEED_READERS = [
  'scenes.location', 'scenes.cast', 'scenes.breakdown', 'scenes.elements', 'scenes.shots', 'scenes.date-days', 'scenes.date-unscheduled',
  'casting.decide', 'paperwork.gaps', 'paperwork.signing',
  'budget.unestimated', 'budget.timesheets', 'budget.approve',
  'brief.open', 'units.answers', 'guide.behind', 'staffing.crafts', 'staffing.posts',
] as const;
export type NeedReader = (typeof NEED_READERS)[number];

/** What a reader reads: the parts of the brain's input it looks at. */
export type NeedInput = 'scenes' | 'cast' | 'elementsByScene' | 'candidates' | 'paperwork' | 'signing' | 'budget' | 'brief' | 'guide' | 'staffing' | 'units';

export interface NeedRule {
  reader: NeedReader;
  /** The area it belongs to, as the surfaces name it ('Cast', 'Budget'). */
  label: string;
  /** The capability that acts on it (lib/roles); null when anyone who can shape the project can. */
  capability: string | null;
  /** Only the project owner can do it. */
  ownerOnly?: boolean;
  /** Where the fix happens. Left out, the reader says (a guide step's own place). */
  place?: Place;
  /** What the reader reads, for "why this?". */
  reads: NeedInput[];
  /** Turned off: the need never surfaces. */
  off?: boolean;
}

const view = (v: Extract<Place, { kind: 'studio' }>['view']): Place => ({ kind: 'studio', tab: 'production', view: v });

export const NEED_RULES: NeedRule[] = [
  { reader: 'scenes.location', label: 'Location', capability: null, place: view('locations'), reads: ['scenes'] },
  { reader: 'scenes.cast', label: 'Cast', capability: 'casting.decide', place: view('cast'), reads: ['scenes', 'cast'] },
  { reader: 'scenes.breakdown', label: 'Breakdown', capability: null, place: view('breakdown'), reads: ['scenes', 'elementsByScene'] },
  { reader: 'scenes.elements', label: 'Breakdown', capability: null, place: view('breakdown'), reads: ['scenes', 'elementsByScene'] },
  { reader: 'scenes.shots', label: 'Shots', capability: null, place: { kind: 'studio', tab: 'story', section: 'scenes' }, reads: ['scenes'] },
  { reader: 'scenes.date-days', label: 'Date', capability: null, place: view('schedule'), reads: ['scenes'] },
  { reader: 'scenes.date-unscheduled', label: 'Date', capability: null, place: view('schedule'), reads: ['scenes'] },
  { reader: 'casting.decide', label: 'Casting', capability: 'casting.decide', place: view('cast'), reads: ['candidates', 'cast', 'scenes'] },
  { reader: 'paperwork.gaps', label: 'Paperwork', capability: 'paperwork.write', place: view('paperwork'), reads: ['paperwork', 'scenes'] },
  { reader: 'paperwork.signing', label: 'Paperwork', capability: 'paperwork.write', place: view('paperwork'), reads: ['signing'] },
  { reader: 'budget.unestimated', label: 'Budget', capability: 'budget.write', place: view('money'), reads: ['budget'] },
  { reader: 'budget.timesheets', label: 'Budget', capability: 'budget.write', place: view('money'), reads: ['budget'] },
  { reader: 'budget.approve', label: 'Budget', capability: null, ownerOnly: true, place: view('money'), reads: ['budget'] },
  { reader: 'brief.open', label: 'Brief', capability: null, place: { kind: 'hub', anchor: 'brief' }, reads: ['brief'] },
  { reader: 'units.answers', label: 'Things', capability: null, place: { kind: 'studio', tab: 'overview' }, reads: ['units'] },
  { reader: 'guide.behind', label: 'Guide', capability: null, reads: ['guide'] },
  { reader: 'staffing.crafts', label: 'Staffing', capability: null, place: view('crew'), reads: ['staffing', 'brief'] },
  { reader: 'staffing.posts', label: 'Staffing', capability: null, place: { kind: 'path', path: '/jobs' }, reads: ['staffing'] },
];
