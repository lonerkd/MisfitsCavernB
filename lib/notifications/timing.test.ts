import { describe, expect, it } from 'vitest';
import { DAILY_CAP, GAP_MIN_AWAY, GAP_MIN_READING, hourIn, pushPacing, readingHours, RELEASE_WAIT_MAX_MIN, releaseWaits } from './timing';
import { readPrefs } from './prefs';

const at = (iso: string) => new Date(iso);
const mins = (base: Date, m: number) => new Date(base.getTime() - m * 60_000);
const NOW = at('2026-12-06T15:00:00Z');
// A person who reads at 15:00 UTC on twelve days.
const readers = Array.from({ length: 12 }, (_, i) => at(`2026-11-${10 + i}T15:10:00Z`));

describe('reading hours', () => {
  it('knows nothing from a few reads, and everything counts', () => {
    expect(readingHours([at('2026-12-01T15:00:00Z')], 'UTC')).toBeNull();
  });
  it('learns the hours the person reads, in their own time zone', () => {
    expect([...readingHours(readers, 'UTC')!]).toEqual([15]);
    expect(hourIn('America/Toronto', NOW)).toBe(10);
    expect([...readingHours(readers, 'America/Toronto')!]).toEqual([10]);
  });
  it('treats a bad zone as UTC rather than failing', () => {
    expect(hourIn('Nowhere/Land', NOW)).toBe(15);
  });
});

describe('pushPacing', () => {
  it('sends the first push of the day', () => {
    expect(pushPacing({ type: 'note', now: NOW, tz: 'UTC', pushedAt: [], readAts: readers })).toBeNull();
  });
  it('keeps a second push close behind the first in the bell, in a reading hour with the short gap', () => {
    expect(pushPacing({ type: 'note', now: NOW, tz: 'UTC', pushedAt: [mins(NOW, GAP_MIN_READING - 1)], readAts: readers })).toBe('gap');
    expect(pushPacing({ type: 'note', now: NOW, tz: 'UTC', pushedAt: [mins(NOW, GAP_MIN_READING + 1)], readAts: readers })).toBeNull();
  });
  it('spaces pushes further apart in an hour the person does not read', () => {
    const night = at('2026-12-06T03:00:00Z');
    expect(pushPacing({ type: 'note', now: night, tz: 'UTC', pushedAt: [mins(night, 20)], readAts: readers })).toBe('gap');
    expect(pushPacing({ type: 'note', now: night, tz: 'UTC', pushedAt: [mins(night, GAP_MIN_AWAY + 1)], readAts: readers })).toBeNull();
  });
  it('uses the short gap everywhere when there is too little to learn from', () => {
    const night = at('2026-12-06T03:00:00Z');
    expect(pushPacing({ type: 'note', now: night, tz: 'UTC', pushedAt: [mins(night, 20)], readAts: [] })).toBeNull();
  });
  it('caps the day, counting only the last 24 hours', () => {
    const many = Array.from({ length: DAILY_CAP }, (_, i) => mins(NOW, 60 + i * 30));
    expect(pushPacing({ type: 'note', now: NOW, tz: 'UTC', pushedAt: many, readAts: readers })).toBe('capped');
    const older = many.map((d) => new Date(d.getTime() - 24 * 3600_000));
    expect(pushPacing({ type: 'note', now: NOW, tz: 'UTC', pushedAt: older, readAts: readers })).toBeNull();
  });
  it('never caps or spaces a call sheet', () => {
    const many = Array.from({ length: DAILY_CAP + 3 }, (_, i) => mins(NOW, 1 + i));
    expect(pushPacing({ type: 'call_sheet', now: NOW, tz: 'UTC', pushedAt: many, readAts: readers })).toBeNull();
  });
});

describe('releaseWaits: what quiet hours held goes out at the hour the person reads', () => {
  const quiet = { on: true, start: '22:00', end: '07:00', tz: 'UTC' };
  const prefs = (extra: Record<string, unknown> = {}) => readPrefs({ quiet, ...extra });
  // Twenty reads, all in the 08:00 hour (UTC): 08 is the one reading hour.
  const at8 = Array.from({ length: 20 }, (_, i) => new Date(`2026-11-${String(i + 1).padStart(2, '0')}T08:1${i % 10}:00Z`));
  const t = (hhmm: string) => new Date(`2026-11-23T${hhmm}:00Z`);

  it('waits just after quiet hours end when a reading hour comes soon', () => {
    expect(releaseWaits(prefs(), at8, t('07:05'))).toBe(true);
    expect(releaseWaits(prefs(), at8, t('07:55'))).toBe(true);
  });
  it('goes in the reading hour', () => {
    expect(releaseWaits(prefs(), at8, t('08:00'))).toBe(false);
  });
  it('never waits past the longest wait after the end', () => {
    expect(RELEASE_WAIT_MAX_MIN).toBe(120);
    const late = Array.from({ length: 20 }, (_, i) => new Date(`2026-11-${String(i + 1).padStart(2, '0')}T10:30:00Z`));
    expect(releaseWaits(prefs(), late, t('07:05'))).toBe(false); // 10:00 is past 09:00: no point waiting
    expect(releaseWaits(prefs(), at8, t('09:00'))).toBe(false);
  });
  it('goes at once with too few reads, with the switch off, or with quiet hours off', () => {
    expect(releaseWaits(prefs(), at8.slice(0, 5), t('07:05'))).toBe(false);
    expect(releaseWaits(prefs({ reading_hour: false }), at8, t('07:05'))).toBe(false);
    expect(releaseWaits(readPrefs({ quiet: { ...quiet, on: false } }), at8, t('07:05'))).toBe(false);
  });
  it('reads the hour in the person’s own zone', () => {
    const toronto = readPrefs({ quiet: { ...quiet, tz: 'America/Toronto' } });
    // 08:xx in Toronto is 13:xx UTC in November.
    const reads = Array.from({ length: 20 }, (_, i) => new Date(`2026-11-${String(i + 1).padStart(2, '0')}T13:20:00Z`));
    expect(releaseWaits(toronto, reads, t('12:10'))).toBe(true); // 07:10 there
    expect(releaseWaits(toronto, reads, t('13:05'))).toBe(false); // 08:05 there
  });
  it('the switch is on by default and only a real boolean changes it', () => {
    expect(readPrefs({}).reading_hour).toBe(true);
    expect(readPrefs({ reading_hour: false }).reading_hour).toBe(false);
    expect(readPrefs({ reading_hour: 'no' }).reading_hour).toBe(true);
  });
});
