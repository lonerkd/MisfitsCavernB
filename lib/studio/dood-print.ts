// The printed day out of days: each cast member against each shoot day (SW start, W work, H hold, WF finish, SWF start and finish the
// same day), with how many days they work. Built on the print kit; landscape. Pure: the view hands over what the stripboard engine computed.
import { DERIVED_DOOD_CODES, DOOD_CODES } from '@/lib/industry/rules';
import type { PrintColumn, PrintDoc } from '@/lib/print/kit';

// Only the codes a schedule can produce, in the shared words.
const LEGEND = DERIVED_DOOD_CODES.map((c) => `${c} ${DOOD_CODES[c].toLowerCase()}${c === 'H' ? ' (between work days, still on the payroll)' : ''}`).join(' · ') + '.';

export interface DoodPrintInput {
  project: string;
  accent?: string | null;
  logo?: string | null;
  /** The shoot days in order (only days with scenes). */
  days: number[];
  rows: Array<{ name: string; cells: string[]; worked: number; /** Per rehearsal column, whether they are called (R). */ rehearsed?: boolean[] }>;
  /** The rehearsal days' column labels, in date order, printed before the shoot days (4.10). */
  rehearsals?: string[];
  generated: string;
}

export function doodDoc(i: DoodPrintInput): PrintDoc {
  const columns: PrintColumn[] = [
    // The name column keeps a fifth of the page however many shoot days there are; the days share the rest (a fixed 5% each pushed the
    // names to a few letters a line once a shoot passed about 14 days).
    { key: 'name', label: 'Cast', width: '22%' },
    ...(i.rehearsals ?? []).map((label, idx) => ({ key: `r${idx}`, label, align: 'center' as const, width: `${Math.min(5, Math.floor((66 / Math.max(1, i.days.length + (i.rehearsals?.length ?? 0))) * 10) / 10)}%` })),
    ...i.days.map((d) => ({ key: `d${d}`, label: `D${d}`, align: 'center' as const, width: `${Math.min(5, Math.floor((66 / Math.max(1, i.days.length + (i.rehearsals?.length ?? 0))) * 10) / 10)}%` })),
    { key: 'worked', label: 'Days', align: 'right', width: '7%' },
  ];
  return {
    title: 'Day out of days',
    kind: i.project,
    accent: i.accent, logo: i.logo,
    meta: [['Cast', i.rows.length], ['Shoot days', i.days.length], ...(i.rehearsals?.length ? [['Rehearsal days', i.rehearsals.length] as [string, number]] : [])],
    blocks: [
      {
        type: 'table',
        columns,
        rows: i.rows.map((r) => ({ name: r.name, ...Object.fromEntries((i.rehearsals ?? []).map((_, idx) => [`r${idx}`, r.rehearsed?.[idx] ? 'R' : null])), ...Object.fromEntries(i.days.map((d, idx) => [`d${d}`, r.cells[idx] || null])), worked: r.worked })),
        empty: 'Nobody is scheduled yet.',
      },
      { type: 'note', text: i.rehearsals?.length ? `${LEGEND.slice(0, -1)} · R rehearse.` : LEGEND },
    ],
    footer: i.project,
    generated: i.generated,
    orientation: 'landscape',
  };
}
