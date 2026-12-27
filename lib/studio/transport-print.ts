// The printed transport sheet: for each dated shoot day, where the company goes and in what order, with each place's
// address and contact. Built on the print kit. Pure.
import type { PrintDoc } from '@/lib/print/kit';

export interface TransportStop { name: string; address: string | null; contact: string | null }
export interface TransportDay { day: number; date: string | null; stops: TransportStop[] }

export interface TransportPrintInput {
  project: string;
  accent?: string | null;
  logo?: string | null;
  days: TransportDay[];
  generated: string;
}

export function transportDoc(i: TransportPrintInput): PrintDoc {
  const moves = i.days.filter((d) => d.stops.length > 1);
  const noAddress = new Set<string>();
  for (const d of i.days) for (const s of d.stops) if (!s.address) noAddress.add(s.name);
  const rows: Array<Record<string, string | number>> = i.days.flatMap((d): Array<Record<string, string | number>> => d.stops.length === 0
    ? [{ day: d.day, date: d.date ?? '', stop: '', location: 'No scenes scheduled', address: '', contact: '' }]
    : d.stops.map((s, n) => ({ day: d.day, date: d.date ?? '', stop: n + 1 as number, location: s.name, address: s.address ?? '', contact: s.contact ?? '' })));
  return {
    title: 'Transport and travel',
    kind: i.project,
    accent: i.accent, logo: i.logo,
    meta: [['Shoot days', i.days.length], ['Days with a company move', moves.length || null]],
    blocks: [
      {
        type: 'table',
        columns: [
          { key: 'day', label: 'Day', width: '7%' }, { key: 'date', label: 'Date', width: '12%' }, { key: 'stop', label: 'Stop', width: '7%' },
          { key: 'location', label: 'Location' }, { key: 'address', label: 'Address' }, { key: 'contact', label: 'Contact' },
        ],
        rows,
        empty: 'No dated shoot days yet.',
      },
      ...(moves.length ? [{ type: 'note' as const, text: `Company moves on day ${moves.map((d) => d.day).join(', ')}: more than one location.` }] : []),
      ...(noAddress.size ? [{ type: 'note' as const, tone: 'warn' as const, text: `No address on file for ${Array.from(noAddress).sort().join(', ')}.` }] : []),
    ],
    footer: i.project,
    generated: i.generated,
  };
}
