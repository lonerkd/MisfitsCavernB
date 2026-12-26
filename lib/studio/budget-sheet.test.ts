// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { budgetSpreadsheetXml, budgetSpreadsheetName, safeText } from './budget-sheet';
import { moneySummary } from './money';
import { CHART_OF_ACCOUNTS, accountFor } from '@/lib/industry/accounts';

const lines = [
  { id: 'a', category: 'Director', description: 'Prep & shoot', amount: 5000, above_the_line: true },
  { id: 'b', category: 'Camera', description: '=HYPERLINK("http://x")', amount: 1200.5 },
  { id: 'c', category: 'Camera', description: '<Rental> "A"', amount: 800 },
];
const spend = [
  { id: 's1', budget_item_id: 'b', amount: 300, status: 'paid' },
  { id: 's2', budget_item_id: 'c', amount: 100, status: 'committed' },
  { id: 's3', budget_item_id: null, amount: 50, status: 'paid' },
];

function build() {
  const sum = moneySummary(lines, spend, [{ user_id: 'u', hours: 10, rate: 20, status: 'approved' }]);
  const by = new Map(lines.map((l) => [l.id, l]));
  const xml = budgetSpreadsheetXml({
    project: 'My <Film> & Co', totals: sum.totals, labourPaid: sum.labour.paid, unassigned: sum.unassigned, generated: '22 Nov 2026',
    lines: sum.lines.map((l) => ({ category: by.get(l.id)!.category, description: by.get(l.id)!.description, planned: l.planned, committed: l.committed, paid: l.paid, left: l.left, above: l.id === 'a' })),
  });
  return { sum, xml };
}

function cells(xml: string) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  expect(doc.getElementsByTagName('parsererror').length).toBe(0);
  return [...doc.getElementsByTagName('Row')].map((r) => [...r.getElementsByTagName('Cell')].map((c) => c.getElementsByTagName('Data')[0]?.textContent ?? ''));
}

describe('budget spreadsheet', () => {
  it('is well-formed XML with above and below the line, category totals and group totals', () => {
    const rows = cells(build().xml);
    const col1 = rows.map((r) => r[1]);
    expect(col1).toEqual(expect.arrayContaining(['Total Director', 'Total Camera', 'Total Above the line', 'Total Below the line', 'GRAND TOTAL']));
    expect(rows.find((r) => r[0] === 'ABOVE THE LINE')).toBeTruthy();
    expect(rows.find((r) => r[0] === 'BELOW THE LINE')).toBeTruthy();
  });

  it('grand total equals the totals the screen shows, and the line rows add up', () => {
    const { sum, xml } = build();
    const rows = cells(xml);
    const grand = rows.find((r) => r[1] === 'GRAND TOTAL')!;
    expect(grand.slice(3).map(Number)).toEqual([sum.totals.planned, sum.totals.committed, sum.totals.paid, sum.totals.left]);
    const camera = rows.find((r) => r[1] === 'Total Camera')!;
    expect(camera.slice(3).map(Number)).toEqual([2000.5, 100, 300, 1600.5]);
    const lineRows = rows.filter((r) => /^\d{4}$/.test(r[0]));
    expect(lineRows.reduce((n, r) => n + Number(r[3]), 0)).toBe(sum.totals.planned);
  });

  it('shows spend on no line and approved labour on their own rows', () => {
    const rows = cells(build().xml);
    expect(rows.find((r) => r[1] === 'Not on a budget line')?.slice(4, 6)).toEqual(['0', '50']);
    expect(rows.find((r) => r[1] === 'Approved labour')?.[5]).toBe('200');
  });

  it('escapes markup and never lets a typed value run as a formula', () => {
    const { xml } = build();
    expect(xml).not.toContain('<Rental>');
    const rows = cells(xml);
    expect(rows.flat()).toContain('<Rental> "A"');
    expect(rows.flat()).toContain("'=HYPERLINK(\"http://x\")");
    expect(rows[0][0]).toBe('My <Film> & Co');
    expect(safeText('-5 apples')).toBe("'-5 apples");
    expect(safeText('Plain')).toBe('Plain');
  });

  it('is one flat budget with no groups when nothing is above the line', () => {
    const xml = budgetSpreadsheetXml({ project: 'P', lines: [{ category: 'Misc', planned: 10, committed: 0, paid: 0, left: 10 }], totals: { planned: 10, committed: 0, paid: 0, left: 10 }, labourPaid: 0, unassigned: { committed: 0, paid: 0 }, generated: 'x' });
    const col0 = cells(xml).map((r) => r[0]);
    expect(col0).toContain('BUDGET');
    expect(col0).not.toContain('ABOVE THE LINE');
  });

  it('names the file from the project', () => {
    expect(budgetSpreadsheetName('My Film: Part 2!')).toBe('budget-my-film-part-2.xml');
    expect(budgetSpreadsheetName('???')).toBe('budget-project.xml');
  });
});

describe('budget spreadsheet in chart mode (account info provided)', () => {
  const directionAccount = CHART_OF_ACCOUNTS.find((a) => a.number === 1300)!;
  const crewAccount = CHART_OF_ACCOUNTS.find((a) => a.number === 2100)!;

  function buildChart() {
    return budgetSpreadsheetXml({
      project: 'P', totals: { planned: 2000, committed: 0, paid: 0, left: 2000 }, labourPaid: 0, unassigned: { committed: 0, paid: 0 }, generated: 'd',
      lines: [
        { category: 'Director', description: 'Prep', planned: 1000, committed: 0, paid: 0, left: 1000, account: directionAccount },
        { category: 'Gaffer', planned: 800, committed: 0, paid: 0, left: 800, account: crewAccount },
        { category: 'Unknown', planned: 200, committed: 0, paid: 0, left: 200, account: null },
      ],
    });
  }

  it('uses real account numbers as the Account column value', () => {
    const rows = cells(buildChart());
    const lineWithAccount = rows.find((r) => r[1] === 'Director');
    expect(lineWithAccount?.[0]).toBe('1300');
    const lineWithCrew = rows.find((r) => r[1] === 'Gaffer');
    expect(lineWithCrew?.[0]).toBe('2100');
  });

  it('groups unmapped lines under "no account" with a blank account column', () => {
    const rows = cells(buildChart());
    const noAccountLine = rows.find((r) => r[1] === 'Unknown');
    expect(noAccountLine).toBeDefined();
    expect(noAccountLine?.[0]).toBe('');
    expect(rows.some((r) => r[1] === 'Total (no account)')).toBe(true);
  });

  it('shows subtotals named by account number and name', () => {
    const rows = cells(buildChart());
    expect(rows.some((r) => r[1] === 'Total 1300 Direction')).toBe(true);
    expect(rows.some((r) => r[1] === 'Total 2100 Crew')).toBe(true);
  });

  it('grand total is correct in chart mode', () => {
    const rows = cells(buildChart());
    const grand = rows.find((r) => r[1] === 'GRAND TOTAL')!;
    expect(Number(grand[3])).toBe(2000);
  });

  it('accountFor wires Director to account 1300', () => {
    const a = accountFor({ category: 'Director' });
    expect(a?.number).toBe(1300);
    expect(a?.name).toBe('Direction');
  });
});

describe('the sheet with fringes', () => {
  const fringed = (over = {}) => budgetSpreadsheetXml({
    project: 'P', labourPaid: 0, unassigned: { committed: 0, paid: 0 }, generated: 'd',
    totals: { planned: 1215, committed: 0, paid: 0, left: 1215 },
    lines: [{ category: 'Gaffer', planned: 1215, base: 1000, fringe: 215, committed: 0, paid: 0, left: 1215 }],
    ...over,
  });
  it('adds Base and Fringe columns before Planned, and the grand total is the fringed total', () => {
    const rows = cells(fringed());
    const head = rows.find((r) => r[0] === 'Account')!;
    expect(head.slice(3, 6)).toEqual(['Base', 'Fringe', 'Planned']);
    const grand = rows.find((r) => r[1] === 'GRAND TOTAL')!;
    expect(grand.slice(3, 6)).toEqual(['1000', '215', '1215']);
  });
  it('is the same sheet as before when there are no fringes', () => {
    const rows = cells(fringed({ lines: [{ category: 'Gaffer', planned: 1000, committed: 0, paid: 0, left: 1000 }], totals: { planned: 1000, committed: 0, paid: 0, left: 1000 } }));
    expect(rows.find((r) => r[0] === 'Account')).toEqual(['Account', 'Category', 'Description', 'Planned', 'Committed', 'Paid', 'Left (negative is over)']);
  });
});

describe('the sheet when every line carries an account decision (chart mode even when none is known)', () => {
  const base = { project: 'P', totals: { planned: 300, committed: 0, paid: 0, left: 300 }, labourPaid: 0, unassigned: { committed: 0, paid: 0 }, generated: 'd' };
  const crew = CHART_OF_ACCOUNTS.find((a) => a.number === 2100)!;

  it('numbers nothing by position when no line is on the chart, and says so', () => {
    const rows = cells(budgetSpreadsheetXml({ ...base, lines: [
      { category: 'Gaffer', planned: 100, committed: 0, paid: 0, left: 100, account: null },
      { category: 'Grip', planned: 200, committed: 0, paid: 0, left: 200, account: null },
    ] }));
    expect(rows.filter((r) => /^\d{4}$/.test(r[0]))).toEqual([]);
    expect(rows.find((r) => r[1] === 'Gaffer')?.[0]).toBe('');
    expect(rows.some((r) => /2 lines have no account/.test(r[0]) && /Gaffer/.test(r[0]) && /Grip/.test(r[0]))).toBe(true);
  });
  it('warns once for a mixed budget and names only the unknown lines', () => {
    const rows = cells(budgetSpreadsheetXml({ ...base, lines: [
      { category: 'Gaffer', planned: 100, committed: 0, paid: 0, left: 100, account: crew },
      { category: 'Mystery', planned: 200, committed: 0, paid: 0, left: 200, account: null },
    ] }));
    const warn = rows.filter((r) => /have no account|has no account/.test(r[0]));
    expect(warn).toHaveLength(1);
    expect(warn[0][0]).toMatch(/Mystery/);
    expect(warn[0][0]).not.toMatch(/Gaffer/);
  });
  it('has no warning row when every line is filed', () => {
    const rows = cells(budgetSpreadsheetXml({ ...base, lines: [{ category: 'Gaffer', planned: 300, committed: 0, paid: 0, left: 300, account: crew }] }));
    expect(rows.some((r) => /no account/.test(r[0]))).toBe(false);
  });
});
