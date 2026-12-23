import { describe, expect, it } from 'vitest';
import { keptKey } from './kept-record';
import { refreshKept, staleKeptProjects } from './refresh-kept';

function store(entries: Record<string, string>) {
  const keys = Object.keys(entries);
  return { length: keys.length, key: (i: number) => keys[i] ?? null, getItem: (k: string) => entries[k] ?? null };
}
const rec = (savedAt: string) => JSON.stringify({ savedAt, scripts: 1, pages: 1, pagesFailed: 0, filesFailed: 0, day: false });
const now = new Date('2026-12-07T12:00:00Z');

describe('staleKeptProjects', () => {
  it('lists this account\'s projects kept a day or more ago, oldest first', () => {
    const s = store({
      [keptKey('p-new', 'u1')]: rec('2026-12-07T06:00:00Z'),
      [keptKey('p-old', 'u1')]: rec('2026-12-05T06:00:00Z'),
      [keptKey('p-older', 'u1')]: rec('2026-12-01T06:00:00Z'),
      [keptKey('p-other', 'u2')]: rec('2026-11-01T06:00:00Z'),
      unrelated: 'x',
    });
    expect(staleKeptProjects(s, 'u1', now)).toEqual(['p-older', 'p-old']);
  });
  it('skips a record it cannot read', () => {
    expect(staleKeptProjects(store({ [keptKey('p', 'u1')]: '{oops' }), 'u1', now)).toEqual([]);
  });
});

describe('refreshKept', () => {
  it('keeps going past a failure and counts what was fetched again', async () => {
    const seen: string[] = [];
    const n = await refreshKept(['a', 'b', 'c'], async (id) => { seen.push(id); if (id === 'b') throw new Error('offline'); });
    expect(seen).toEqual(['a', 'b', 'c']);
    expect(n).toBe(2);
  });
});
