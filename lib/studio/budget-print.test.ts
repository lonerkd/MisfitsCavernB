import { describe, it, expect } from 'vitest';
import { budgetDoc, type BudgetPrintInput } from './budget-print';
import { printHtml } from '@/lib/print/kit';

const fmt = (n: number) => `USD ${n.toFixed(0)}`;
const input = (over: Partial<BudgetPrintInput> = {}): BudgetPrintInput => ({
  project: 'The Pier', accent: null, format: fmt, generated: 'd', labourPaid: 0, unassigned: { committed: 0, paid: 0 },
  lines: [{ label: 'Camera — kit', planned: 1000, committed: 200, paid: 300, left: 500 }, { label: 'Food', planned: 400, committed: 0, paid: 500, left: -100 }],
  totals: { planned: 1400, committed: 200, paid: 800, left: 400 }, ...over,
});

describe('the printed budget', () => {
  it('shows planned, committed, paid and left for each line, with a total row', () => {
    const html = printHtml(budgetDoc(input()));
    for (const s of ['Camera — kit', 'USD 1000', 'USD 200', 'USD 300', 'USD 500', 'USD 100 over', '>Total<', '<dt>Left</dt><dd>USD 400</dd>']) expect(html).toContain(s);
    expect(html).toContain('<td class="right">—</td>'); // Food has nothing committed
    expect(html).not.toContain('over its planned budget');
  });
  it('warns when the project is over, and notes labour and money on no line', () => {
    const html = printHtml(budgetDoc(input({ totals: { planned: 1000, committed: 0, paid: 1200, left: -200 }, labourPaid: 150, unassigned: { committed: 40, paid: 60 } })));
    expect(html).toContain('The project is USD 200 over its planned budget.');
    expect(html).toContain('<dt>Over by</dt><dd>USD 200</dd>');
    expect(html).toContain('Paid includes USD 150 of approved labour.');
    expect(html).toContain('Not on any budget line: USD 40 committed, USD 60 paid.');
  });
  it('says so when there are no lines', () => {
    expect(printHtml(budgetDoc(input({ lines: [] })))).toContain('No budget lines yet.');
  });
  it('prints above and below the line as two groups with subtotals when any line is above', () => {
    const html = printHtml(budgetDoc(input({ lines: [
      { label: 'Director', planned: 1000, committed: 0, paid: 0, left: 1000, above: true },
      { label: 'Camera', planned: 400, committed: 0, paid: 100, left: 300, above: false },
    ] })));
    for (const s of ['Above the line', 'Below the line', '>Subtotal<', 'USD 1000', 'USD 400']) expect(html).toContain(s);
    expect(html.indexOf('Above the line')).toBeLessThan(html.indexOf('Below the line'));
  });
});

describe('the printed budget with fringes', () => {
  it('prints Base and Fringe beside Planned only when a line carries a fringe', () => {
    const plain = printHtml(budgetDoc(input()));
    expect(plain).not.toContain('>Fringe<');
    const html = printHtml(budgetDoc(input({
      lines: [{ label: 'Gaffer', planned: 1215, base: 1000, fringe: 215, committed: 0, paid: 0, left: 1215 }],
      totals: { planned: 1215, committed: 0, paid: 0, left: 1215 },
    })));
    for (const s of ['>Base<', '>Fringe<', 'USD 1000', 'USD 215', 'USD 1215']) expect(html).toContain(s);
  });
});

describe('the printed budget with accounts', () => {
  const lines = (a: number | null | undefined) => [{ label: 'Gaffer', planned: 10, committed: 0, paid: 0, left: 10, ...(a === undefined ? {} : { account: a }) }];
  it('is exactly what it was when no line carries an account decision', () => {
    expect(printHtml(budgetDoc(input({ lines: lines(undefined), totals: { planned: 10, committed: 0, paid: 0, left: 10 } })))).not.toContain('Account');
  });
  it('adds an Account column with the number, blank for an unknown line, and a warning', () => {
    const doc = budgetDoc(input({ lines: [{ label: 'Director', planned: 5, committed: 0, paid: 0, left: 5, account: 1300 }, { label: 'Mystery', planned: 7, committed: 0, paid: 0, left: 7, account: null }], totals: { planned: 12, committed: 0, paid: 0, left: 12 } }));
    const html = printHtml(doc);
    expect(html).toContain('Account');
    expect(html).toContain('1300');
    expect(html).toMatch(/1 line has no account[^<]*Mystery/);
  });
});
