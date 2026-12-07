import { describe, expect, it } from 'vitest';
import { lockedPageLabels } from './locked-pages';
import type { PageLine } from './paginate';

const wrap = (t: string, w: number): string[] => {
  const n = Math.max(1, Math.floor(w * 10));
  const out: string[] = [];
  for (let i = 0; i < Math.max(t.length, 1); i += n) out.push(t.slice(i, i + n));
  return out;
};
const opts = { wrap };
const script = (n: number, tag = 'a'): PageLine[] =>
  Array.from({ length: n }, (_, i) => ({ type: 'action', text: `${tag} ${i}` }));

describe('lockedPageLabels', () => {
  it('keeps numbers when nothing changed', () => {
    const s = script(150);
    const r = lockedPageLabels(s, s, opts);
    expect(r.labels).toEqual(r.labels.map((_, i) => String(i + 1)));
    expect(r.omitted).toEqual([]);
  });

  it('spills added lines onto a lettered page instead of renumbering', () => {
    const locked = script(150);
    // 60 new lines inserted after the first 10: later pages must keep their locked numbers.
    const current = [...locked.slice(0, 10), ...script(60, 'new'), ...locked.slice(10)];
    const r = lockedPageLabels(current, locked, opts);
    expect(r.labels.some((l) => /^\d+[A-Z]$/.test(l))).toBe(true);
    expect(r.labels[r.labels.length - 1]).toBe(String(lockedPageCount(locked)));
  });

  it('lists a page whose lines were all cut as omitted', () => {
    const locked = script(150);
    const current = [...locked.slice(0, 5), ...locked.slice(100)];
    const r = lockedPageLabels(current, locked, opts);
    expect(r.omitted.length).toBeGreaterThan(0);
  });
});

function lockedPageCount(l: PageLine[]): number {
  return lockedPageLabels(l, l, opts).labels.length;
}

import { pageSlots } from './locked-pages';
describe('pageSlots', () => {
  it('prints an omitted page where it was', () => {
    expect(pageSlots(['1', '2', '4'], [3]).map((s) => s.label)).toEqual(['1', '2', '3 OMITTED', '4']);
    expect(pageSlots(['1', '2'], [3]).map((s) => s.label)).toEqual(['1', '2', '3 OMITTED']);
  });
});

import { referenceSnapshot } from './locked-pages';
describe('referenceSnapshot', () => {
  it('prefers the database copy, newest last, and falls back to the cache', () => {
    expect(referenceSnapshot([{ snapshot: 'a' }, { snapshot: 'b' }], [{ snapshot: 'c' }])).toBe('b');
    expect(referenceSnapshot([], [{ snapshot: 'c' }])).toBe('c');
    expect(referenceSnapshot([], [])).toBe('');
  });
});
