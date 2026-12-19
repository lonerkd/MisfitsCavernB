// The print suite: one catalogue of everything the project can put on
// paper (owner, 2026-12-13, the MIX design). A dedicated hub lists every
// document grouped by where the work lives; the scattered Print / PDF +
// CSV pairs elsewhere route into the suite instead of standing alone.
// Two contexts keep their local pair, because printing there is part of
// the act itself: ScriptOS (the change report/list beside the script)
// and the call sheet (the day's sheet and sides, on the day). Every
// document is built by its own tool from the data on screen there — the
// catalogue names where each one lives, it never rebuilds one from
// stale copies.
import { RECORD_PRINT } from '@/lib/studio/records-print';
import type { RecordKind } from '@/lib/supabase/productionRecords';

export interface PrintSuiteEntry {
  id: string;
  /** The document, in the words its button uses ("the budget"). */
  label: string;
  group: PrintSuiteGroup;
  /** Where the document is made: a Studio address, or the editor. */
  href: string;
  /** Kept local by design: ScriptOS and the call sheet print in place. */
  local?: 'scriptos' | 'call-sheet';
  /** CSV (and Excel, where offered) beside Print / PDF. */
  formats: string;
}

export const PRINT_SUITE_GROUPS = [
  'ScriptOS — prints in place',
  'The shoot — prints in place',
  'Write',
  'Library',
  'Prep',
  'Shoot logs',
  'Post',
  'Office',
] as const;
export type PrintSuiteGroup = (typeof PRINT_SUITE_GROUPS)[number];

const studio = (view: string) => `/studio?tab=production&view=${view}`;
const post = (view: string) => `/studio?tab=post&view=${view}`;

/** The hub's own address (Office › Print suite). */
export const PRINT_SUITE_HREF = '/studio?tab=production&section=print';

const NAMED: PrintSuiteEntry[] = [
  { id: 'change-report', label: 'the change report', group: 'ScriptOS — prints in place', href: '/editor', local: 'scriptos', formats: 'Print / PDF · CSV' },
  { id: 'change-list', label: 'the change list', group: 'ScriptOS — prints in place', href: '/editor', local: 'scriptos', formats: 'Print / PDF · CSV' },
  { id: 'call-sheet', label: 'the call sheet', group: 'The shoot — prints in place', href: studio('schedule'), local: 'call-sheet', formats: 'Print / PDF · CSV' },
  { id: 'sides', label: "each actor's sides", group: 'The shoot — prints in place', href: studio('schedule'), local: 'call-sheet', formats: 'Print / PDF' },
  { id: 'character-bible', label: 'the character bible', group: 'Write', href: '/studio?tab=story&section=characters', formats: 'Print / PDF · CSV' },
  { id: 'world-bible', label: 'the world bible', group: 'Write', href: '/studio?tab=story&view=world', formats: 'Print / PDF · CSV' },
  { id: 'world-notes', label: 'the world notes', group: 'Write', href: '/studio?tab=story&view=world', formats: 'Print / PDF · CSV' },
  { id: 'revision-history', label: 'the revision history', group: 'Write', href: studio('revisions'), formats: 'Print / PDF · CSV' },
  { id: 'mood-board', label: 'the mood board', group: 'Library', href: '/studio?tab=library&section=boards', formats: 'Print / PDF' },
  { id: 'element-report', label: 'the element report', group: 'Prep', href: studio('breakdown'), formats: 'Print / PDF · CSV' },
  { id: 'location-report', label: 'the location report', group: 'Prep', href: studio('breakdown'), formats: 'Print / PDF · CSV' },
  { id: 'one-liner', label: 'the one-liner', group: 'Prep', href: studio('schedule'), formats: 'Print / PDF · CSV' },
  { id: 'day-out-of-days', label: 'the day out of days', group: 'Prep', href: studio('dood'), formats: 'Print / PDF · CSV' },
  { id: 'shot-list', label: 'the shot list', group: 'Prep', href: studio('shots'), formats: 'Print / PDF · CSV' },
  { id: 'continuity', label: 'the continuity sheet', group: 'Prep', href: studio('continuity'), formats: 'Print / PDF · CSV' },
  { id: 'wardrobe', label: 'the wardrobe and make-up sheet', group: 'Prep', href: studio('continuity'), formats: 'Print / PDF · CSV' },
  { id: 'locations', label: 'the locations list', group: 'Prep', href: studio('locations'), formats: 'Print / PDF · CSV' },
  { id: 'casting', label: 'the casting sheet', group: 'Prep', href: studio('cast'), formats: 'Print / PDF · CSV' },
  { id: 'audition-day', label: 'the audition day', group: 'Prep', href: studio('cast'), formats: 'Print / PDF · CSV' },
  { id: 'crew-list', label: 'the crew list', group: 'Prep', href: studio('crew'), formats: 'Print / PDF · CSV' },
  { id: 'editor-package', label: "the editor's package", group: 'Post', href: post('editorial'), formats: 'Print / PDF · CSV' },
  { id: 'budget', label: 'the budget', group: 'Office', href: studio('money'), formats: 'Print / PDF · CSV · Excel' },
  { id: 'cash-flow', label: 'the cash flow', group: 'Office', href: studio('money'), formats: 'Print / PDF · CSV' },
  { id: 'paperwork', label: 'the paperwork index', group: 'Office', href: studio('paperwork'), formats: 'Print / PDF · CSV' },
];

/** Which suite group a record tool's view belongs to. */
function recordGroup(view: string): PrintSuiteGroup {
  if (['camera', 'sound', 'scriptsup', 'mediaoffload', 'stills'].includes(view)) return 'Shoot logs';
  if (['editorial', 'spotting', 'cues', 'vfx', 'colour', 'titles'].includes(view)) return 'Post';
  if (['po', 'claims', 'risk', 'comms'].includes(view)) return 'Office';
  if (view === 'director') return 'Write';
  return 'Prep';
}

const RECORDS: PrintSuiteEntry[] = (Object.keys(RECORD_PRINT) as RecordKind[])
  .filter((kind) => !RECORD_PRINT[kind].retired)
  .map((kind) => {
    const spec = RECORD_PRINT[kind];
    const group = recordGroup(spec.view);
    return {
      id: `records:${kind}`,
      label: spec.title.charAt(0).toLowerCase() + spec.title.slice(1),
      group,
      href: group === 'Post' ? post(spec.view) : studio(spec.view),
      formats: 'Print / PDF · CSV',
    };
  });

/** Every printable document, grouped in the order of the work. */
export const PRINT_SUITE: PrintSuiteEntry[] = [...NAMED, ...RECORDS];

export function printSuiteByGroup(entries: readonly PrintSuiteEntry[] = PRINT_SUITE): Array<{ group: PrintSuiteGroup; entries: PrintSuiteEntry[] }> {
  return PRINT_SUITE_GROUPS
    .map((group) => ({ group, entries: entries.filter((e) => e.group === group) }))
    .filter((g) => g.entries.length > 0);
}
