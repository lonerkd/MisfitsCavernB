import { describe, it, expect } from 'vitest';
import { hhmm, nextSlotTime, auditionDayDoc, auditionDayText, type AuditionDayView } from './audition-day';
import { printHtml } from '@/lib/print/kit';
import { hasTable } from '@/lib/print/csv';

const day: AuditionDayView = {
  date: '2026-12-05', generalCall: '09:00:00', slotMinutes: 20, address: '12 Pier Rd', notes: 'Bring sides\nParking at the back',
  slots: [
    { id: 'b', time: '09:20:00', candidate: 'Bo <i>Lin</i>', character: 'JUDE', notes: null },
    { id: 'a', time: '09:00:00', candidate: 'Ana Reyes', character: 'MAYA', notes: 'Callback read', sides: 'Sc. 12, 14A' },
  ],
};

describe('audition day times', () => {
  it('trims seconds', () => { expect(hhmm('09:00:00')).toBe('09:00'); expect(hhmm('9:05')).toBe('09:05'); });
  it('starts at the general call and steps by the slot length', () => {
    expect(nextSlotTime('09:00', 20, [])).toBe('09:00');
    expect(nextSlotTime('09:00:00', 20, ['09:00:00'])).toBe('09:20');
    expect(nextSlotTime('09:00', 20, ['09:00', '09:40'])).toBe('09:20');
  });
  it('gives nothing when the day runs out or the input is bad', () => {
    expect(nextSlotTime('23:50', 20, [])).toBeNull();
    expect(nextSlotTime('nope', 20, [])).toBeNull();
    expect(nextSlotTime('09:00', 0, [])).toBeNull();
  });
});

describe('the audition day sheet', () => {
  it('prints in time order with the day facts, and escapes markup', () => {
    const html = printHtml(auditionDayDoc(day, { project: 'The Pier', generated: 'd' }));
    expect(html.indexOf('Ana Reyes')).toBeLessThan(html.indexOf('Bo '));
    for (const s of ['Audition day', '12 Pier Rd', 'Callback read', 'Bring sides']) expect(html).toContain(s);
    expect(html).not.toContain('<i>Lin</i>');
    expect(hasTable(auditionDayDoc(day, { project: 'The Pier', generated: 'd' }))).toBe(true);
  });
  it('says so on an empty day', () => {
    expect(printHtml(auditionDayDoc({ ...day, slots: [] }, { project: 'P', generated: 'd' }))).toContain('No one scheduled yet.');
  });
  it('shares as text in time order', () => {
    const t = auditionDayText(day, 'The Pier');
    expect(t).toContain('General call 09:00, 12 Pier Rd');
    expect(t.indexOf('09:00  Ana Reyes (MAYA): Callback read')).toBeLessThan(t.indexOf('09:20  Bo'));
    expect(t.endsWith('Parking at the back')).toBe(true);
  });
});

describe('per-slot sides', () => {
  it('print in their own column and in the text, only where a slot has them', () => {
    const html = printHtml(auditionDayDoc(day, { project: 'The Pier', generated: 'd' }));
    expect(html).toContain('Sides');
    expect(html).toContain('Sc. 12, 14A');
    const text = auditionDayText(day, 'The Pier');
    expect(text).toContain('Ana Reyes (MAYA), reads Sc. 12, 14A: Callback read');
    expect(text).not.toMatch(/JUDE\), reads/);
  });
});

import { auditionDayLine } from './audition-day';
describe('auditionDayLine', () => {
  it('says the call, the count and the place, never a name', () => {
    const l = auditionDayLine({ id: 'd', day_date: '2027-01-05', general_call: '09:00:00', location_address: '12 High St', count: 1 });
    expect(l).toContain('call 09:00'); expect(l).toContain('1 candidate'); expect(l).not.toContain('1 candidates'); expect(l).toContain('at 12 High St');
  });
  it('drops the place when there is none', () => {
    expect(auditionDayLine({ id: 'd', day_date: 'x', general_call: '10:30', location_address: null, count: 3 })).toBe('Audition day · x · call 10:30 · 3 candidates');
  });
});
