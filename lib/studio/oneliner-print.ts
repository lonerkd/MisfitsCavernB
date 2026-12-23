// The one-liner: the shooting schedule at one line per scene, in shooting order, each day closed by its page total. Built on the
// print kit, so it prints, saves as PDF and saves as CSV. Day and date are columns as well as the day's heading, because a CSV
// keeps columns and not headings. Pure: the stripboard hands over plain facts.
import type { PrintBlock, PrintDoc } from '@/lib/print/kit';
import { pages, STRIP_LABEL, type StripKind } from './stripboard';

export interface OneLinerDay {
  day: number;
  /** yyyy-mm-dd, or null when the day has none. */
  date: string | null;
  eighths: number;
  scenes: Array<{ number: string; heading: string; kind: StripKind; cast: string[]; eighths: number }>;
}

export interface OneLinerInput {
  project: string;
  accent?: string | null;
  logo?: string | null;
  days: OneLinerDay[];
  generated: string;
}

export function oneLinerDoc(i: OneLinerInput): PrintDoc {
  const days = i.days.filter((d) => d.scenes.length > 0);
  const blocks: PrintBlock[] = days.map((d): PrintBlock => ({
    type: 'table',
    title: `Day ${d.day}${d.date ? ` · ${d.date}` : ''}`,
    columns: [
      { key: 'day', label: 'Day', width: '5%' }, { key: 'date', label: 'Date', width: '11%' }, { key: 'n', label: 'Sc', width: '6%' },
      { key: 'h', label: 'Scene' }, { key: 'k', label: 'I/E · D/N', width: '13%' }, { key: 'c', label: 'Cast', width: '25%' },
      { key: 'p', label: 'Pages', align: 'right', width: '8%' },
    ],
    rows: d.scenes.map((s) => ({ day: d.day, date: d.date ?? '', n: s.number, h: s.heading, k: STRIP_LABEL[s.kind], c: s.cast.join(', '), p: pages(s.eighths) })),
    totals: { h: `End of day ${d.day}: ${d.scenes.length} scene${d.scenes.length === 1 ? '' : 's'}`, p: pages(d.eighths) },
  }));
  if (!blocks.length) blocks.push({ type: 'note', text: 'Nothing is scheduled yet.' });
  return {
    title: 'One-liner',
    kind: 'Schedule',
    subtitle: i.project,
    accent: i.accent, logo: i.logo,
    meta: [['Scenes', days.reduce((n, d) => n + d.scenes.length, 0)], ['Days', days.length], ['Pages', pages(days.reduce((n, d) => n + d.eighths, 0))]],
    blocks,
    footer: i.project,
    generated: i.generated,
    orientation: 'landscape',
  };
}
