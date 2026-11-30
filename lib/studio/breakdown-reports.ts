// The two reports a breakdown is asked for beside its sheets: what has to be found (every element by category, with the scenes
// and shoot days that need it) and where the film is shot (every set in the script, with its scenes, pages, days and cast).
// Built on the print kit, so both print, save as PDF and save as CSV. The category and the place are columns as well as
// headings, because a CSV keeps columns and not headings. Pure: the view hands over plain facts.
import type { PrintBlock, PrintDoc } from '@/lib/print/kit';
import { pages } from './stripboard';

/** A report made before its lists are read would print blanks as facts (no address, "not in this script"): say why instead. */
export function assertReportRead(lists: Array<[what: string, status: 'loading' | 'ready' | 'error']>): void {
  const failed = lists.filter(([, s]) => s === 'error').map(([w]) => w);
  if (failed.length) throw new Error(`Could not load ${failed.join(', ')}. Reload and try again.`);
  const waiting = lists.filter(([, s]) => s !== 'ready').map(([w]) => w);
  if (waiting.length) throw new Error(`Still loading ${waiting.join(', ')}. Try again in a moment.`);
}

interface ReportInput { project: string; accent?: string | null; logo?: string | null; generated: string }

export interface ReportElement {
  category: string;
  name: string;
  status: string;
  scenes: number[];
  days: number[];
  /** Formatted already; '' when it has no price and no category rate. */
  cost: string;
}

const uniq = (n: number[]) => [...new Set(n)].sort((a, b) => a - b);

/** `elements` arrive in the order the categories are set in. `showing` names the filter on screen, when there is one. */
export function elementReportDoc(i: ReportInput & { elements: ReportElement[]; showing?: string }): PrintDoc {
  const byCategory = new Map<string, ReportElement[]>();
  for (const e of i.elements) byCategory.set(e.category, [...(byCategory.get(e.category) ?? []), e]);
  const blocks: PrintBlock[] = [...byCategory].map(([category, list]): PrintBlock => ({
    type: 'table',
    title: `${category} (${list.length})`,
    columns: [
      { key: 'cat', label: 'Category', width: '14%' }, { key: 'name', label: 'Element' }, { key: 'status', label: 'Status', width: '11%' },
      { key: 'scenes', label: 'Scenes', width: '18%' }, { key: 'days', label: 'Days', width: '11%' }, { key: 'cost', label: 'Cost', align: 'right', width: '10%' },
    ],
    rows: [...list].sort((a, b) => a.name.localeCompare(b.name)).map((e) => ({
      cat: category, name: e.name, status: e.status,
      scenes: uniq(e.scenes).join(', ') || 'Not in this script', days: uniq(e.days).join(', '), cost: e.cost,
    })),
  }));
  if (!blocks.length) blocks.push({ type: 'note', text: i.showing ? 'No element matches what is on screen.' : 'Nothing is broken down yet.' });
  return {
    title: 'Element report',
    kind: i.project,
    subtitle: i.showing ? `Showing ${i.showing}` : 'Every element, by category',
    accent: i.accent, logo: i.logo,
    meta: [['Elements', i.elements.length], ['Categories', byCategory.size]],
    blocks,
    footer: i.project,
    generated: i.generated,
    orientation: 'landscape',
  };
}

export interface ReportScene {
  number: number;
  heading: string;
  /** The set the scene is at; '' when the script names none. */
  place: string;
  /** "INT · DAY" and so on. */
  kind: string;
  eighths: number;
  day: number;
  cast: string[];
}

export interface ReportPlaceRecord { name: string; address?: string | null; status?: string | null }

export function locationReportDoc(i: ReportInput & { scenes: ReportScene[]; records?: ReportPlaceRecord[] }): PrintDoc {
  const key = (s: string) => s.trim().toUpperCase();
  const places = new Map<string, ReportScene[]>();
  for (const sc of i.scenes) places.set(key(sc.place), [...(places.get(key(sc.place)) ?? []), sc]);
  const records = new Map((i.records ?? []).map((r) => [key(r.name), r]));
  const sum = (list: ReportScene[]) => list.reduce((n, s) => n + s.eighths, 0);
  // The busiest sets first; scenes that name no place last.
  const ordered = [...places].sort(([a, x], [b, y]) => Number(!a) - Number(!b) || sum(y) - sum(x) || a.localeCompare(b));
  const blocks: PrintBlock[] = ordered.map(([name, list]): PrintBlock => {
    const label = name || 'No place named';
    const record = records.get(name);
    return {
      type: 'section',
      title: label,
      blocks: [
        { type: 'facts', items: [
          ['Address', record?.address], ['Status', record?.status], ['Pages', pages(sum(list))],
          ['Shoot days', uniq(list.map((s) => s.day)).join(', ')],
          ['Cast', [...new Set(list.flatMap((s) => s.cast))].sort().join(', ')],
        ] },
        { type: 'table', columns: [
          { key: 'place', label: 'Place', width: '13%' }, { key: 'a', label: 'Address', width: '15%' }, { key: 'st', label: 'Status', width: '9%' }, { key: 'n', label: 'Sc', width: '4%' }, { key: 'h', label: 'Scene' },
          { key: 'k', label: 'I/E · D/N', width: '10%' }, { key: 'c', label: 'Cast', width: '15%' }, { key: 'd', label: 'Day', width: '4%' }, { key: 'p', label: 'Pages', align: 'right', width: '6%' },
        ], rows: [...list].sort((a, b) => a.number - b.number).map((s) => ({ place: label, a: record?.address ?? '', st: record?.status ?? '', c: s.cast.join(', '), n: s.number, h: s.heading, k: s.kind, d: s.day, p: pages(s.eighths) })) },
      ],
    };
  });
  if (!blocks.length) blocks.push({ type: 'note', text: 'There are no scenes yet.' });
  return {
    title: 'Location report',
    kind: i.project,
    subtitle: 'Every set in the script, with its scenes',
    accent: i.accent, logo: i.logo,
    meta: [['Places', ordered.filter(([n]) => n).length], ['Scenes', i.scenes.length], ['Pages', pages(sum(i.scenes))]],
    blocks,
    footer: i.project,
    generated: i.generated,
    orientation: 'landscape',
  };
}
