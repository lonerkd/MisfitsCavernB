// The budget by account: the chart of accounts (`lib/industry/accounts.ts`) with each line filed under its account number, a subtotal per
// account, lines the chart does not know listed apart with a warning, and the chart itself as a legend. Built on the print kit. Pure.
import type { PrintBlock, PrintColumn, PrintDoc } from '@/lib/print/kit';
import { CHART_OF_ACCOUNTS, type AccountedLine, type ChartResult } from '@/lib/industry/accounts';

export interface AccountsPrintInput {
  project: string;
  accent?: string | null;
  logo?: string | null;
  chart: ChartResult<AccountedLine>;
  format: (n: number) => string;
  generated: string;
}

const COLUMNS: PrintColumn[] = [{ key: 'account', label: 'Account', width: '12%' }, { key: 'label', label: 'Line' }, { key: 'planned', label: 'Planned', align: 'right', width: '14%' }, { key: 'committed', label: 'Committed', align: 'right', width: '14%' }, { key: 'paid', label: 'Paid', align: 'right', width: '14%' }, { key: 'left', label: 'Left', align: 'right', width: '16%' }];

export function accountsDoc(i: AccountsPrintInput): PrintDoc {
  const f = i.format;
  const dash = (n: number) => (n ? f(n) : '—');
  const left = (n: number) => (n < 0 ? `${f(-n)} over` : f(n));
  const label = (l: AccountedLine) => (l.description ? `${l.category} — ${l.description}` : l.category);
  const money = (s: { planned: number; committed: number; paid: number; left: number }) => ({ planned: f(s.planned), committed: dash(s.committed), paid: dash(s.paid), left: left(s.left) });
  const blocks: PrintBlock[] = [
    ...(i.chart.warnings.length ? [{ type: 'note' as const, tone: 'warn' as const, text: `${i.chart.unmapped.length} ${i.chart.unmapped.length === 1 ? 'line is' : 'lines are'} not on the chart of accounts and ${i.chart.unmapped.length === 1 ? 'has' : 'have'} no account number.` }] : []),
    ...i.chart.accounts.map((g): PrintBlock => ({
      type: 'table', title: `${g.account.number} ${g.account.name}`, columns: COLUMNS,
      rows: g.lines.map((l) => ({ account: String(g.account.number), label: label(l), ...money(l) })),
      totals: { label: 'Subtotal', ...money(g.subtotal) },
    })),
    ...(i.chart.unmapped.length ? [{
      type: 'table' as const, title: 'No account', columns: COLUMNS,
      rows: i.chart.unmapped.map((l) => ({ account: '', label: label(l), ...money(l) })),
      totals: { label: 'Subtotal', ...money(i.chart.unmappedSubtotal) },
    }] : []),
    {
      type: 'table', title: 'The chart', columns: [{ key: 'number', label: 'Account', width: '16%' }, { key: 'name', label: 'Name' }, { key: 'side', label: 'Side', width: '24%' }],
      rows: CHART_OF_ACCOUNTS.map((a) => ({ number: String(a.number), name: a.name, side: a.above ? 'Above the line' : 'Below the line' })),
    },
  ];
  return { title: 'Budget by account', kind: 'Chart of accounts', subtitle: i.project, accent: i.accent, logo: i.logo, meta: [], blocks, footer: i.project, generated: i.generated };
}
