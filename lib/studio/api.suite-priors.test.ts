import { describe, expect, it } from 'vitest';
import { createStudioApi } from './api';

describe('listSuitePriorRows reads every page', () => {
  it('asks again while a page comes back full', async () => {
    const elements = Array.from({ length: 1001 }, (_, i) => ({ name: `Thing ${i}`, category_id: 'c1' }));
    const db = { from: (table: string) => {
      const all: unknown[] = table === 'breakdown_elements' ? elements : table === 'breakdown_categories' ? [{ id: 'c1', key: 'props', label: 'Props' }] : [];
      const b = { select: () => b, eq: () => b, order: () => b, range: (from: number, to: number) => Promise.resolve({ data: all.slice(from, Math.min(to + 1, from + 1000)), error: null }) };
      return b;
    } };
    const got = await createStudioApi(db as never).listSuitePriorRows('p1', 's1');
    expect(got.failed).toEqual([]);
    expect(got.elements).toHaveLength(1001);
  });

  it('adds what the caller tagged in their other projects, and a failed memory read is left out without failing the rest', async () => {
    const from = () => { const b = { select: () => b, eq: () => b, order: () => b, range: () => Promise.resolve({ data: [], error: null }) }; return b; };
    const calls: Array<[string, unknown]> = [];
    const ok = { from, rpc: (fn: string, args: unknown) => { calls.push([fn, args]); return Promise.resolve({ data: [{ name: 'Lantern', category_key: 'props', projects: 2 }], error: null }); } };
    const got = await createStudioApi(ok as never).listSuitePriorRows('p1', 's1');
    expect(calls).toEqual([['breakdown_memory', { p_exclude: 'p1' }]]);
    expect(got.memory).toEqual([{ name: 'Lantern', category_key: 'props', projects: 2 }]);
    expect(got.failed).toEqual([]);
    const broken = { from, rpc: () => Promise.resolve({ data: null, error: { message: 'no' } }) };
    const without = await createStudioApi(broken as never).listSuitePriorRows('p1', 's1');
    expect(without.memory).toEqual([]);
    expect(without.failed).toEqual([]);
  });
});
