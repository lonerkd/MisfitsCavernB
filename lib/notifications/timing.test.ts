import { describe, expect, it } from 'vitest';
import { DAILY_CAP, GAP_MIN_AWAY, GAP_MIN_READING, hourIn, pushPacing, readingHours } from './timing';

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
