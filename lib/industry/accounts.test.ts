import { describe, expect, it } from 'vitest';
import { accountFor, CHART_OF_ACCOUNTS, contractLineAccount, contractTotalsByAccount, isChartAccount, groupByAccount, accountsByLine, parseOverrides, pruneOverrides, withOverride, withoutOverride, type AccountedLine } from './accounts';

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

describe('per-project overrides', () => {
  const lines = [line('1', 'Director fee', 'Direction', 500), line('2', 'Gaffer', 'Lighting', 9), line('3', 'Lead cast', 'Cast', 40)];
  it('with no override (or an empty one) the result is exactly the default', () => {
    const base = groupByAccount(lines);
    expect(groupByAccount(lines, {})).toEqual(base);
    expect(groupByAccount(lines, undefined)).toEqual(base);
    expect(base.overridden).toEqual([]);
  });
  it('an override wins over the default, and files an unknown line', () => {
    const r = groupByAccount(lines, { '1': 1400, '2': 2100 });
    expect(r.accounts.map((g) => [g.account.number, g.lines.map((l) => l.id)])).toEqual([[1400, ['1', '3']], [2100, ['2']]]);
    expect(r.unmapped).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.overridden).toEqual(['1', '2']);
  });
  it('an override naming an account that is not on the chart is ignored, so the default stands', () => {
    const r = groupByAccount(lines, { '1': 9999, '2': 9999 });
    expect(r.accounts.map((g) => g.account.number)).toEqual([1300, 1400]);
    expect(r.unmapped.map((l) => l.id)).toEqual(['2']);
    expect(r.overridden).toEqual([]);
  });
  it('a line without an override is still warned about', () => {
    expect(groupByAccount(lines, { '1': 1400 }).warnings).toHaveLength(1);
  });
  it('reset: dropping the entry restores the default', () => {
    expect(groupByAccount(lines, withoutOverride({ '1': 1400 }, '1'))).toEqual(groupByAccount(lines));
  });
  it('reads stored overrides defensively and sets them without touching the rest', () => {
    expect(parseOverrides({ a: 1300, b: 'x', c: 4242, d: null })).toEqual({ a: 1300 });
    expect(parseOverrides(null)).toEqual({});
    expect(parseOverrides([1300])).toEqual({});
    expect(withOverride({ a: 1300 }, 'b', 2100)).toEqual({ a: 1300, b: 2100 });
    expect(withoutOverride({ a: 1300, b: 2100 }, 'a')).toEqual({ b: 2100 });
    expect(withOverride({}, 'a', 4242)).toEqual({});
  });
  it('keeps overrides only for lines that still exist', () => {
    expect(pruneOverrides({ a: 1300, gone: 2100 }, ['a'])).toEqual({ a: 1300 });
  });
});

describe('accountsByLine (the one resolver the screen, print and exports share)', () => {
  const lines = [line('1', 'Director fee', 'Direction', 500), line('2', 'Gaffer', 'Lighting', 9), line('3', 'Lead cast', 'Cast', 40)];
  it('is null for a line the chart does not know, never a guess', () => {
    expect(accountsByLine(lines).get('2')).toBeNull();
  });
  it('honours an override, and ignores one that is off the chart', () => {
    const m = accountsByLine(lines, { '2': 2100, '1': 4242 });
    expect(m.get('2')?.number).toBe(2100);
    expect(m.get('1')?.number).toBe(1300);
  });
  it('places every line exactly where groupByAccount does', () => {
    const o = { '2': 2100, '3': 1200 };
    const by = accountsByLine(lines, o);
    for (const g of groupByAccount(lines, o).accounts) for (const l of g.lines) expect(by.get(l.id)?.number).toBe(g.account.number);
    for (const l of groupByAccount(lines, o).unmapped) expect(by.get(l.id)).toBeNull();
  });
});

describe('contract lines on the chart', () => {
  const byLine = accountsByLine([{ id: 'cam', category: 'Equipment', description: null }, { id: 'odd', category: 'Snacks', description: null }]);
  const cam = byLine.get('cam');
  it('files a line by the account it names, else by its budget line, else under none', () => {
    expect(cam).not.toBeNull();
    expect(contractLineAccount({ account_number: 1100, budget_item_id: 'cam' }, byLine)?.number).toBe(1100);
    expect(contractLineAccount({ account_number: null, budget_item_id: 'cam' }, byLine)?.number).toBe(cam!.number);
    expect(contractLineAccount({ account_number: null, budget_item_id: 'odd' }, byLine)).toBeNull();
    expect(contractLineAccount({ account_number: null, budget_item_id: null }, byLine)).toBeNull();
    expect(contractLineAccount({ account_number: 4242, budget_item_id: 'cam' }, byLine)).toBeNull();
  });
  it('totals what the contracts commit on each account, and what they file under none', () => {
    const t = contractTotalsByAccount([
      { id: '1', amount: 100.1, budget_item_id: 'cam', account_number: null },
      { id: '2', amount: 0.2, budget_item_id: 'cam', account_number: null },
      { id: '3', amount: 50, budget_item_id: null, account_number: 1100 },
      { id: '4', amount: 7, budget_item_id: null, account_number: null },
    ], byLine);
    expect(t.byAccount.get(cam!.number)).toBe(100.3);
    expect(t.byAccount.get(1100)).toBe(50);
    expect(t.unfiled).toBe(7);
    expect(isChartAccount(1100)).toBe(true);
    expect(isChartAccount(4242)).toBe(false);
  });
});
