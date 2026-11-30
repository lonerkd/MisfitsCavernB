import { describe, expect, it } from 'vitest';
import { createStudioApi } from './api';

describe('listSuitePriorRows reads every page', () => {
  it('asks again while a page comes back full', async () => {
    const elements = Array.from({ length: 1001 }, (_, i) => ({ name: `Thing ${i}`, category_id: 'c1' }));
    const db = { from: (table: string) => {
      const all: unknown[] = table === 'breakdown_elements' ? elements : table === 'breakdown_categories' ? [{ id: 'c1', key: 'props', label: 'Props' }] : [];
      const b = { select: () => b, eq: () => b, order: () => b, range: (from: number, to: number) => Promise.resolve({ data: all.slice(from, Math.min(to + 1, from + 1000)), error: null }) };
      return b;
    }, rpc: () => {
      const b = { select: () => b, range: () => Promise.resolve({ data: [], error: null }) };
      return b;
    } };
    const got = await createStudioApi(db as never).listSuitePriorRows('p1', 's1');
    expect(got.failed).toEqual([]);
    expect(got.elements).toHaveLength(1001);
  });
});
