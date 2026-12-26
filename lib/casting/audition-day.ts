// An audition day, a kind of call sheet: a date, a general call, an address and a time slot per candidate. Pure helpers (slot
// times, the printed sheet, the share-as-text) so the board and the tests use the same ones. Built on the print kit, which
// escapes every string.
import type { PrintBlock, PrintDoc } from '@/lib/print/kit';

export interface AuditionSlotView { id: string; time: string; candidate: string; character: string; notes: string | null; sides?: string | null; status?: string | null }
export interface AuditionDayView {
  date: string;            // YYYY-MM-DD
  generalCall: string;     // HH:MM[:SS]
  slotMinutes: number;
  address: string | null;
  notes: string | null;
  slots: AuditionSlotView[];
}

/** "09:00:00" -> "09:00". Anything else comes back as it was. */
export function hhmm(t: string | null | undefined): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(t ?? '');
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : (t ?? '');
}

const toMinutes = (t: string) => { const m = /^(\d{1,2}):(\d{2})/.exec(t); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };
const fromMinutes = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;

/**
 * The first free slot on a day: the general call, then one slot length after the other, skipping times already taken.
 * Null when the next slot would run past midnight.
 */
export function nextSlotTime(generalCall: string, slotMinutes: number, taken: string[]): string | null {
  const start = toMinutes(generalCall);
  if (Number.isNaN(start) || !(slotMinutes > 0)) return null;
  const used = new Set(taken.map((t) => toMinutes(t)));
  for (let t = start; t + slotMinutes <= 24 * 60; t += slotMinutes) if (!used.has(t)) return fromMinutes(t);
  return null;
}

const dayLabel = (iso: string) => {
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
};

const ordered = (d: AuditionDayView) => [...d.slots].sort((a, b) => hhmm(a.time).localeCompare(hhmm(b.time)));

export function auditionDayDoc(d: AuditionDayView, p: { project: string; accent?: string | null; logo?: string | null; generated: string }): PrintDoc {
  const blocks: PrintBlock[] = [
    { type: 'facts', items: [['Date', dayLabel(d.date)], ['General call', hhmm(d.generalCall)], ['Slot', `${d.slotMinutes} min`], ['Where', d.address || 'to be confirmed']] },
    {
      type: 'table',
      columns: [{ key: 'time', label: 'Time', width: '11%' }, { key: 'candidate', label: 'Candidate', width: '25%' }, { key: 'role', label: 'Role', width: '18%' }, { key: 'sides', label: 'Sides', width: '16%' }, { key: 'notes', label: 'Notes' }],
      rows: ordered(d).map((s) => ({ time: hhmm(s.time), candidate: s.candidate, role: s.character, sides: s.sides ?? null, notes: s.notes })),
      empty: 'No one scheduled yet.',
    },
  ];
  if (d.notes) blocks.push({ type: 'section', title: 'Notes', blocks: [{ type: 'list', items: d.notes.split('\n').filter(Boolean) }] });
  return {
    title: 'Audition day',
    kind: p.project,
    accent: p.accent, logo: p.logo,
    meta: [['Date', d.date], ['Candidates', d.slots.length]],
    blocks,
    footer: p.project,
    generated: p.generated,
  };
}

/** The day as plain text, to paste into a message. */
export function auditionDayText(d: AuditionDayView, project: string): string {
  const lines = [`${project}: audition day`, dayLabel(d.date), `General call ${hhmm(d.generalCall)}${d.address ? `, ${d.address}` : ''}`, ''];
  for (const s of ordered(d)) lines.push(`${hhmm(s.time)}  ${s.candidate} (${s.character})${s.sides ? `, reads ${s.sides}` : ''}${s.notes ? `: ${s.notes}` : ''}`);
  if (d.slots.length === 0) lines.push('No one scheduled yet.');
  if (d.notes) lines.push('', d.notes);
  return lines.join('\n');
}

export interface AuditionDayNote { id: string; day_date: string; general_call: string; location_address: string | null; count: number }

/** One line for the schedule: "Audition day · Tue 5 Jan · call 09:00 · 6 candidates · at 12 High St". Names stay on the casting board. */
export function auditionDayLine(d: AuditionDayNote): string {
  const date = new Date(`${d.day_date}T12:00:00`);
  const when = Number.isNaN(date.getTime()) ? d.day_date : date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  return ['Audition day', when, `call ${hhmm(d.general_call)}`, `${d.count} candidate${d.count === 1 ? '' : 's'}`, d.location_address ? `at ${d.location_address}` : null].filter(Boolean).join(' · ');
}
