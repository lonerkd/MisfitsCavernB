'use client';

import { VerticalFadeScroller } from '@/components/ui/fades';
import React, { useMemo } from 'react';
import { money } from '@/lib/studio';
import { useProject } from '@/lib/os';
import { patchProjectSettings } from '@/lib/supabase/progress';
import type { ProjectSettings } from '@/lib/types/settings';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import type { BudgetLine, MoneySummary } from '@/lib/studio/money';
import { useLoad } from '@/lib/hooks/useLoad';
import { listContractLines } from '@/lib/supabase/contractLines';
import { CHART_OF_ACCOUNTS, accountsByLine, contractTotalsByAccount, groupByAccount, parseOverrides, pruneOverrides, withOverride, withoutOverride, type AccountedLine } from '@/lib/industry/accounts';
import { accountsDoc } from '@/lib/studio/accounts-print';
import { PrintButton } from '@/components/ui/PrintButton';
import { useStudio } from '../StudioContext';
import s from '../studio.module.css';

const cell = { padding: 6, textAlign: 'right' } as const;

/**
 * The budget by standard account number (`lib/industry/accounts.ts`), from the lines already on the budget screen. A line the chart does
 * not know is listed under "No account" with a warning; it is never given a number. Nothing here is stored: the account is read from the
 * line's group and name every time, so it cannot drift from the budget. It is a closed disclosure, so the budget screen above stays the
 * one place its lines are listed until someone asks for the by-account view.
 */
export function AccountsSection({ lines, summary }: { lines: BudgetLine[]; summary: MoneySummary }) {
  const { project, isOwner } = useStudio();
  const { refreshProject } = useProject();
  const { toast } = useToast();
  const overrides = useMemo(() => parseOverrides((project.settings as ProjectSettings | null)?.accountOverrides), [project.settings]);
  const chart = useMemo(() => {
    const byId = new Map(lines.map((l) => [l.id, l]));
    const rows: AccountedLine[] = summary.lines.map((l) => ({ id: l.id, category: byId.get(l.id)?.category ?? l.label, description: byId.get(l.id)?.description, planned: l.planned, committed: l.committed, paid: l.paid, left: l.left }));
    return groupByAccount(rows, overrides);
  }, [lines, summary.lines, overrides]);
  const overridden = useMemo(() => new Set(chart.overridden), [chart.overridden]);
  // What the project's contracts commit, filed the way the lines are: a contract line's own account, else its budget line's.
  const contractRead = useLoad(`accounts-contract-lines:${project.id}`, () => listContractLines(project.id));
  const contracts = useMemo(() => {
    const rows = (contractRead.data ?? []).map((l) => ({ id: l.id, amount: Number(l.amount), budget_item_id: l.budget_item_id, account_number: l.account_number }));
    if (!rows.length) return null;
    const totals = contractTotalsByAccount(rows, accountsByLine(lines, overrides));
    const filed = CHART_OF_ACCOUNTS.filter((a) => totals.byAccount.has(a.number)).map((a) => ({ account: a, amount: totals.byAccount.get(a.number) ?? 0 }));
    return { filed, unfiled: totals.unfiled };
  }, [contractRead.data, lines, overrides]);

  /** `value` is an account number, or '' for the default (the reset). Owner only: the settings write is the owner's. */
  const file = async (id: string, value: string) => {
    const next = pruneOverrides(value ? withOverride(overrides, id, Number(value)) : withoutOverride(overrides, id), lines.map((l) => l.id));
    try {
      await patchProjectSettings(project.id, { accountOverrides: next });
      await refreshProject(project.id);
      toast(value ? 'Filed under that account' : 'Back to the default account', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Couldn’t save the account', 'error');
    }
  };
  const dash = (v: number) => (v ? money(v) : '—');
  const left = (v: number) => (v < 0 ? <span style={{ color: 'var(--danger)' }}>{money(-v)} over</span> : money(v));
  const name = (l: AccountedLine) => (l.description ? `${l.category}: ${l.description}` : l.category);

  return (
    <details className={s.stack} style={{ gap: 12 }} data-testid="accounts-section">
      <summary className={s.hint} style={{ cursor: 'pointer' }}>
        Budget by account{chart.unmapped.length > 0 ? ` · ${chart.unmapped.length} ${chart.unmapped.length === 1 ? 'line has' : 'lines have'} no account` : ''}
      </summary>
      <p className={s.hint} style={{ margin: '8px 0' }}>The same lines, filed under standard account numbers.</p>
      <div style={{ marginBottom: 8 }}>
        <PrintButton label="the budget by account" build={() => accountsDoc({ project: project.title, accent: project.accent_color, logo: project.logo_url, chart, format: money, generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) })} />
      </div>
      {chart.warnings.length > 0 && (
        <div role="alert" className={s.hint} data-testid="accounts-warning" style={{ margin: 0 }}>
          <strong>{chart.unmapped.length} {chart.unmapped.length === 1 ? 'line has' : 'lines have'} no account.</strong>
          <ul style={{ margin: '4px 0 0', paddingLeft: 20 }}>{chart.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
        </div>
      )}
      <VerticalFadeScroller maxHeight={lines.length > 15 ? '70dvh' : 'none'} aria-label={lines.length > 15 ? 'All accounts' : undefined}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }} data-testid="accounts-table">
        <caption className="sr-only">Budget lines by account number: planned, committed, paid, left</caption>
        <thead>
          <tr className={s.hint} style={{ textAlign: 'left' }}>
            <th scope="col" style={{ padding: 6, fontWeight: 400, width: 70 }}>Account</th>
            <th scope="col" style={{ padding: 6, fontWeight: 400 }}>Line</th>
            {['Planned', 'Committed', 'Paid', 'Left'].map((h) => <th key={h} scope="col" style={{ padding: 6, fontWeight: 400, textAlign: 'right' }}>{h}</th>)}
            <th scope="col" style={{ padding: 6, fontWeight: 400, width: 190 }}>Filed under</th>
          </tr>
        </thead>
        {[...chart.accounts.map((g) => ({ key: String(g.account.number), number: String(g.account.number), title: g.account.name, lines: g.lines, subtotal: g.subtotal })),
          ...(chart.unmapped.length ? [{ key: 'none', number: '', title: 'No account', lines: chart.unmapped, subtotal: chart.unmappedSubtotal }] : [])].map((g) => (
          <tbody key={g.key} aria-label={`${g.number} ${g.title}`.trim()}>
            <tr style={{ borderTop: '1px solid var(--hairline)' }}>
              <th scope="colgroup" colSpan={7} style={{ padding: '10px 6px 4px', textAlign: 'left', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--fg-muted)' }}>{g.number ? `${g.number} · ${g.title}` : g.title}</th>
            </tr>
            {g.lines.map((l) => (
              <tr key={l.id} style={{ borderTop: '1px solid var(--hairline)' }}>
                <td style={{ padding: 6 }}>{g.number || ''}</td>
                <td style={{ padding: 6 }}>{name(l)}</td>
                <td style={cell}>{money(l.planned)}</td><td style={cell}>{dash(l.committed)}</td><td style={cell}>{dash(l.paid)}</td><td style={cell}>{left(l.left)}</td>
                <td style={{ padding: 6 }}>
                  {isOwner ? (
                    <Select size="sm" aria-label={`Account for ${l.category}`} value={overridden.has(l.id) ? String(g.number) : ''} onChange={(e) => void file(l.id, e.target.value)}>
                      <option value="">{overridden.has(l.id) ? 'Back to the default' : 'Default'}</option>
                      {CHART_OF_ACCOUNTS.map((a) => <option key={a.number} value={a.number}>{a.number} · {a.name}</option>)}
                    </Select>
                  ) : (overridden.has(l.id) ? <span className={s.hint}>Set by the owner</span> : null)}
                </td>
              </tr>
            ))}
            <tr style={{ borderTop: '1px solid rgba(var(--ink-rgb), 0.12)', fontWeight: 600 }}>
              <th scope="row" colSpan={2} style={{ padding: 6, textAlign: 'left', fontWeight: 600 }}>{g.title} subtotal</th>
              <td style={cell}>{money(g.subtotal.planned)}</td><td style={cell}>{dash(g.subtotal.committed)}</td><td style={cell}>{dash(g.subtotal.paid)}</td><td style={cell}>{left(g.subtotal.left)}</td><td />
            </tr>
          </tbody>
        ))}
      </table>
      </VerticalFadeScroller>
      {contractRead.error ? (
        <p role="alert" className={s.hint} style={{ margin: 0 }}>
          Couldn’t load what the contracts commit. <Button type="button" variant="ghost" size="sm" onClick={() => contractRead.reload()}>Try again</Button>
        </p>
      ) : contracts && (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }} data-testid="accounts-contracts">
          <caption className={s.hint} style={{ textAlign: 'left', padding: '6px 0' }}>Under contract: what the contracts in Paperwork commit on each account</caption>
          <tbody>
            {contracts.filed.map((c) => (
              <tr key={c.account.number} style={{ borderTop: '1px solid var(--hairline)' }}>
                <th scope="row" style={{ padding: 6, textAlign: 'left', fontWeight: 400 }}>{c.account.number} · {c.account.name}</th>
                <td style={cell}>{money(c.amount)}</td>
              </tr>
            ))}
            {contracts.unfiled > 0 && (
              <tr style={{ borderTop: '1px solid var(--hairline)' }}>
                <th scope="row" style={{ padding: 6, textAlign: 'left', fontWeight: 400, color: 'var(--warn)' }}>No account: name a budget line or an account on the contract line</th>
                <td style={cell}>{money(contracts.unfiled)}</td>
              </tr>
            )}
          </tbody>
        </table>
      )}
      <details>
        <summary className={s.hint} style={{ cursor: 'pointer' }}>The chart of accounts</summary>
        <ul className={s.hint} style={{ margin: '6px 0 0', paddingLeft: 20 }} data-testid="accounts-legend">
          {CHART_OF_ACCOUNTS.map((a) => <li key={a.number}>{a.number} · {a.name} ({a.above ? 'above' : 'below'} the line)</li>)}
        </ul>
      </details>
    </details>
  );
}
