import { describe, expect, it } from 'vitest';
import { accountFor, CHART_OF_ACCOUNTS, groupByAccount, type AccountedLine } from './accounts';

const line = (id: string, category: string, description: string | null, planned: number, paid = 0): AccountedLine => ({ id, category, description, planned, committed: 0, paid, left: planned - paid });

describe('chart of accounts', () => {
  it('has unique, ascending numbers, and above-the-line accounts come first', () => {
    const nums = CHART_OF_ACCOUNTS.map((a) => a.number);
    expect(new Set(nums).size).toBe(nums.length);
    expect(nums).toEqual([...nums].sort((a, b) => a - b));
    expect(CHART_OF_ACCOUNTS.filter((a) => a.above).every((a) => a.number < 2000)).toBe(true);
  });
  it('files a template line by its group, and a hand-typed one by its own name', () => {
    expect(accountFor({ category: 'Director fee', description: 'Direction' })?.number).toBe(1300);
    expect(accountFor({ category: 'Cast', description: '' })?.number).toBe(1400);
    expect(accountFor({ category: 'Story & rights', description: null })?.number).toBe(1100);
  });
  it('never guesses: an unknown line has no account', () => {
    expect(accountFor({ category: 'Gaffer', description: 'Lighting crew' })).toBeNull();
  });
  it('keeps numbers the same whatever else is in the budget', () => {
    const a = groupByAccount([line('1', 'x', 'Cast', 10)]).accounts[0].account.number;
    const b = groupByAccount([line('0', 'y', 'Crew', 5), line('1', 'x', 'Cast', 10), line('2', 'z', 'Insurance', 1)]).accounts.find((g) => g.lines[0].id === '1')!.account.number;
    expect(a).toBe(1400);
    expect(b).toBe(1400);
  });
  it('groups in account order, subtotals add up to the whole, and unmapped lines warn', () => {
    const r = groupByAccount([line('1', 'Camera pkg', 'Equipment', 100, 40), line('2', 'Lead cast', 'Cast', 50), line('3', 'Mystery', 'Other', 7), line('4', 'Lens rental', 'Equipment', 20)]);
    expect(r.accounts.map((g) => g.account.number)).toEqual([1400, 2300]);
    expect(r.accounts[1].subtotal).toEqual({ planned: 120, committed: 0, paid: 40, left: 80 });
    expect(r.unmapped.map((l) => l.id)).toEqual(['3']);
    expect(r.warnings).toEqual(['“Mystery” is not on the chart of accounts, so it has no account number.']);
    const total = r.accounts.reduce((n, g) => n + g.subtotal.planned, 0) + r.unmappedSubtotal.planned;
    expect(total).toBe(177);
  });
  it('is empty for an empty budget', () => {
    expect(groupByAccount([])).toMatchObject({ accounts: [], unmapped: [], warnings: [] });
  });
});
