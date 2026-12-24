import { describe, expect, it } from 'vitest';
import { groupByAccount } from '@/lib/industry/accounts';
import { accountsDoc } from './accounts-print';

const l = (id: string, category: string, description: string | null, planned: number) => ({ id, category, description, planned, committed: 0, paid: 0, left: planned });

describe('budget by account print', () => {
  const doc = accountsDoc({ project: 'P', chart: groupByAccount([l('1', 'Director fee', 'Direction', 500), l('2', 'Gaffer', 'Lighting', 9)]), format: (n) => `$${n}`, generated: 'today' });
  it('titles each account with its number, lists unmapped lines apart and warns', () => {
    const titles = doc.blocks.filter((b) => b.type === 'table').map((b) => (b as { title?: string }).title);
    expect(titles).toEqual(['1300 Direction', 'No account', 'The chart']);
    expect(doc.blocks.some((b) => b.type === 'note' && /not on the chart of accounts/.test((b as { text: string }).text))).toBe(true);
  });
});
