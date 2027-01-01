'use client';

import { VerticalFadeScroller } from '@/components/ui/fades';
import { InlineAdd, RecordCard, RecordList, Section } from '../blocks';
import { undoableDelete } from '@/lib/os/undo-rows';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import React, { useEffect, useMemo, useState } from 'react';
import { Check, Clock, DollarSign, Plus, Store, Trash2, X } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { NeedsCapability } from '@/components/roles/NeedsCapability';
import { useBreakdown } from '@/lib/breakdown';
import { costNote, sceneCosts } from '@/lib/studio/scene-cost';
import {
  money, moneySummary, studio, useExpenses, useTimesheets,
  type BudgetItem, type Expense, type Timesheet, type Vendor,
} from '@/lib/studio';
import { groupAboveBelow } from '@/lib/studio/budget-templates';
import { useStudio } from '../StudioContext';
import { ErrorBar, } from '../ui';
import { PrintButton } from '@/components/ui/PrintButton';
import { ToolHeader } from '../ToolHeader';
import { budgetDoc } from '@/lib/studio/budget-print';
import { budgetSpreadsheetXml, budgetWorkbookName } from '@/lib/studio/budget-sheet';
import { spreadsheetXmlToXlsx } from '@/lib/studio/xlsx';
import { accountsByLine, parseOverrides } from '@/lib/industry/accounts';
import type { ProjectSettings } from '@/lib/types/settings';
import { BudgetLines } from './BudgetLines';
import { BudgetApproval } from './BudgetApproval';
import { CashFlowSection } from './CashFlowSection';
import { AccountsSection } from './AccountsSection';
import { LinkedRecords, useLinkedRecordCounts } from './LinkedRecords';
import { LabourSection } from './LabourSection';
import { GearCostsSection } from './GearCostsSection';
import { LocationCostsSection } from './LocationCostsSection';
import { TaxSection } from './TaxSection';
import s from '../studio.module.css';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { Skeleton } from '@/components/ui/Skeleton';
import { PillZone } from '@/components/island/PillZone';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useLoadingHold } from '@/components/ui/useLoadingHold';

type CrewName = { user_id: string; username: string };

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * The money: each budget line's plan against what's committed (a purchase
 * order is out) and paid, the vendors, and the crew's hours. Paid spend keeps
 * the budget line's actual in step on the project page. The owner holds all of
 * it; a role sees the budget if its craft grants `budget.read` and runs spend
 * and vendors with `budget.write`; everyone logs their own hours here.
 */
export function MoneyView({ crew }: { crew: CrewName[] }) {
  const { project, userId, isOwner } = useStudio();
  const caps = useMyCapabilities(project.id);
  const seesBudget = caps.can('budget.read');
  const runsBudget = caps.can('budget.write');
  const expenses = useExpenses(project.id);
  const timesheets = useTimesheets(project.id);
  // A failed read is said, never shown as an empty budget: "No budget lines yet" over a budget that did not load invites a second one.
  const [read, setRead] = useState<{ projectId: string; lines: BudgetItem[]; failed: string | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [vendorsFailed, setVendorsFailed] = useState(false);
  const { toast } = useToast();
  const mine = read?.projectId === project.id ? read : null;
  const lines = useMemo(() => mine?.lines ?? [], [mine]);

  useEffect(() => {
    let live = true;
    studio.listBudgetLines(project.id)
      .then((rows) => { if (live) setRead({ projectId: project.id, lines: rows, failed: null }); })
      .catch((e) => { if (live) setRead({ projectId: project.id, lines: [], failed: e instanceof Error ? e.message : 'Couldn’t load the budget' }); });
    if (runsBudget) studio.listVendors(project.id).then((v) => { if (live) { setVendors(v); setVendorsFailed(false); } }, () => { if (live) setVendorsFailed(true); });
    return () => { live = false; };
  }, [project.id, runsBudget, seesBudget, attempt]);
  const reload = () => {
    studio.listBudgetLines(project.id)
      .then((rows) => setRead({ projectId: project.id, lines: rows, failed: null }))
      .catch(() => toast('Saved, but the budget couldn’t be re-read. Reload to see it.', 'error'));
  };

  // The project's currency (slice 4): totals convert foreign lines at their stored rates. A change in the tax section
  // is kept here so the totals follow at once, before the project itself is re-read.
  const [currencyOverride, setCurrencyOverride] = useState<string | null>(null);
  const projectCurrency = currencyOverride ?? project.currency ?? 'CAD';
  const summary = useMemo(() => moneySummary(lines, expenses.rows, timesheets.rows, projectCurrency), [lines, expenses.rows, timesheets.rows, projectCurrency]);
  const aboveIds = useMemo(() => new Set(lines.filter((l) => l.above_the_line).map((l) => l.id)), [lines]);
  const groups = useMemo(() => groupAboveBelow(summary.lines, aboveIds), [summary.lines, aboveIds]);
  // The chart account of each line, the owner's overrides first: the one answer the screen, the print/CSV and the Excel file all use.
  const accountOf = useMemo(() => accountsByLine(lines, parseOverrides((project.settings as ProjectSettings | null)?.accountOverrides)), [lines, project.settings]);
  const budgetExcel = () => {
    const byId = new Map(lines.map((l) => [l.id, l]));
    const xml = budgetSpreadsheetXml({
        project: project.title, totals: summary.totals, labourPaid: summary.labour.paid, unassigned: summary.unassigned,
        lines: summary.lines.map((l) => { const src = byId.get(l.id); const cat = src?.category ?? l.label; const desc = src?.description; return { category: cat, description: desc, planned: l.planned, base: l.base, fringe: l.fringe, committed: l.committed, paid: l.paid, left: l.left, above: aboveIds.has(l.id), account: accountOf.get(l.id) ?? null }; }),
        generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
    });
    return { fileName: budgetWorkbookName(project.title), bytes: spreadsheetXmlToXlsx(xml), type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
  };
  const nameOf = useMemo(() => new Map(crew.map((c) => [c.user_id, c.username])), [crew]);

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 1000 }}>
      {!caps.loading && !seesBudget && (
        <NeedsCapability className={s.hint} projectId={project.id} capability="budget.read" lead="The budget is held by the people who run the money. Your own hours are below." />
      )}
      {seesBudget && !mine && <Skeleton label="Loading the budget" height={220} radius="md" />}
      {seesBudget && mine?.failed && <ErrorBar message={mine.failed} onRetry={() => { setRead(null); setAttempt((n) => n + 1); }} />}
      {seesBudget && mine && !mine.failed && (
        <>
          <section aria-label="Budget vs spend" className={s.stack} style={{ gap: 12 }}>
            <ToolHeader icon={<DollarSign size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.money} title="Budget vs spend" purpose="What was planned, what is committed, what is paid, and what is left."
              next={lines.length === 0 ? { text: runsBudget ? 'Start from a template below, add the first budget line, or let the breakdown write them.' : 'No budget lines yet.' } : summary.totals.left < 0 ? { text: `Over budget by ${money(-summary.totals.left)}.` } : null}
              actions={<PrintButton label="the budget" excel={() => budgetExcel()} build={() => budgetDoc({
                project: project.title, accent: project.accent_color, logo: project.logo_url, lines: summary.lines.map((l) => ({ ...l, above: aboveIds.has(l.id), account: accountOf.get(l.id)?.number ?? null })), totals: summary.totals, labourPaid: summary.labour.paid, unassigned: summary.unassigned, format: money,
                generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
              })} />} />
            <BudgetApproval projectId={project.id} isOwner={isOwner} lines={lines} approvedAt={project.budget_approved_at} approvedTotal={project.budget_approved_total} approvedLines={project.budget_approved_lines} approvedBy={project.budget_approved_by} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
              {([
                ['Planned', summary.totals.planned, summary.lines.some((l) => l.fringe) ? `Includes ${money(summary.lines.reduce((n, l) => n + l.fringe, 0))} of fringes` : undefined],
                ['Committed', summary.totals.committed, 'Purchase orders out, not yet paid'],
                ['Paid', summary.totals.paid, summary.labour.paid ? `Includes ${money(summary.labour.paid)} of approved labour` : undefined],
                ['Left', summary.totals.left, undefined],
              ] as Array<[string, number, string | undefined]>).map(([label, v, hint]) => (
                <div key={label} className={s.panel} style={{ padding: 12 }} title={hint}>
                  <div className={s.hint}>{label}</div>
                  <div style={{ fontFamily: 'var(--display)', fontSize: 'var(--display-4)', fontWeight: 800, letterSpacing: '-0.02em', color: label === 'Left' && v < 0 ? 'var(--danger)' : undefined }}>{money(v)}</div>
                </div>
              ))}
            </div>
            {summary.fxMissing > 0 && (
              <p className={s.hint} role="alert" style={{ margin: 0 }}>
                {summary.fxMissing} {summary.fxMissing === 1 ? 'line is' : 'lines are'} in another currency with no stored rate,
                so {summary.fxMissing === 1 ? 'it is' : 'they are'} counted at face value in {projectCurrency} until a rate is stored on the line.
              </p>
            )}
            {lines.length === 0 ? (
              <p className={s.hint}>{runsBudget ? 'No budget lines yet. Start from a template below, add a line, or update from the breakdown.' : 'No budget lines yet.'}</p>
            ) : (
              <VerticalFadeScroller maxHeight={summary.lines.length > 15 ? '70dvh' : 'none'} aria-label={summary.lines.length > 15 ? 'All budget lines by group' : undefined}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <caption className="sr-only">Each budget line: planned, committed, paid, left</caption>
                <thead>
                  <tr className={s.hint} style={{ textAlign: 'left' }}>
                    <th scope="col" style={{ padding: 6, fontWeight: 400 }}>Line</th>
                    {['Planned', 'Committed', 'Paid', 'Left'].map((h) => <th key={h} scope="col" style={{ padding: 6, fontWeight: 400, textAlign: 'right' }}>{h}</th>)}
                  </tr>
                </thead>
                {groups.map((g) => (
                  <tbody key={g.key} aria-label={g.label}>
                    <tr style={{ borderTop: '1px solid var(--hairline)' }}>
                      <th scope="colgroup" colSpan={5} style={{ padding: '10px 6px 4px', textAlign: 'left', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--fg-muted)' }}>{g.label}</th>
                    </tr>
                    {g.lines.map((l) => (
                      <tr key={l.id} style={{ borderTop: '1px solid var(--hairline)' }}>
                        <td style={{ padding: 6 }}>{l.label}{l.currency && l.currency !== projectCurrency ? <div className={s.hint} style={{ margin: 0, fontSize: 11 }}>in {l.currency} × {l.fx}</div> : null}</td>
                        <td style={{ padding: 6, textAlign: 'right' }} title={l.fringe ? `${money(l.base)} + ${money(l.fringe)} fringe` : undefined}>{money(l.planned)}{l.fringe ? <div className={s.hint} style={{ margin: 0, fontSize: 11 }}>{money(l.base)} + {money(l.fringe)} fringe</div> : null}</td>
                        <td style={{ padding: 6, textAlign: 'right' }}>{l.committed ? money(l.committed) : '—'}</td>
                        <td style={{ padding: 6, textAlign: 'right' }}>{l.paid ? money(l.paid) : '—'}</td>
                        <td style={{ padding: 6, textAlign: 'right', color: l.left < 0 ? 'var(--danger)' : undefined }}>{l.left < 0 ? `${money(-l.left)} over` : money(l.left)}</td>
                      </tr>
                    ))}
                    <tr style={{ borderTop: '1px solid rgba(var(--ink-rgb), 0.12)', fontWeight: 600 }}>
                      <th scope="row" style={{ padding: 6, textAlign: 'left', fontWeight: 600 }}>{g.label} subtotal</th>
                      <td style={{ padding: 6, textAlign: 'right' }}>{money(g.subtotal.planned)}</td>
                      <td style={{ padding: 6, textAlign: 'right' }}>{g.subtotal.committed ? money(g.subtotal.committed) : '—'}</td>
                      <td style={{ padding: 6, textAlign: 'right' }}>{g.subtotal.paid ? money(g.subtotal.paid) : '—'}</td>
                      <td style={{ padding: 6, textAlign: 'right', color: g.subtotal.left < 0 ? 'var(--danger)' : undefined }}>{g.subtotal.left < 0 ? `${money(-g.subtotal.left)} over` : money(g.subtotal.left)}</td>
                    </tr>
                  </tbody>
                ))}
              </table>
              </VerticalFadeScroller>
            )}
          </section>

          {lines.length > 0 && <AccountsSection lines={lines} summary={summary} />}

          {runsBudget && <BudgetLines projectId={project.id} userId={userId} lines={lines} onChange={reload} projectCurrency={projectCurrency} />}

          <CashFlowSection lines={lines} expenses={expenses.rows} timesheets={timesheets.rows} projectCurrency={projectCurrency} />

          <LabourSection crew={crew} onChange={reload} />

          <GearCostsSection onChange={reload} />
          <LocationCostsSection onChange={reload} />

          <TaxSection lines={lines} projectCurrency={projectCurrency} onCurrency={setCurrencyOverride} onChange={reload} />

          <SceneCostSection />

          {runsBudget && vendorsFailed && <ErrorBar message="Couldn’t read the vendors." onRetry={() => setAttempt((n) => n + 1)} />}

          {runsBudget ? (
            <SpendSection lines={lines} vendors={vendors} rows={expenses.rows}
              onChange={(row, removedId) => { if (row) expenses.upsertLocal(row); else if (removedId) expenses.removeLocal(removedId); }}
              onVendor={(v) => setVendors((prev) => [...prev, v].sort((a, b) => a.name.localeCompare(b.name)))} />
          ) : (
            <NeedsCapability className={s.hint} projectId={project.id} capability="budget.write" lead="You can see the budget. Spend and vendors are kept by the people who run it." />
          )}
        </>
      )}

      <HoursSection rows={timesheets.rows} canShape={runsBudget} userId={userId} nameOf={nameOf}
        onChange={(row, removedId) => { if (row) timesheets.upsertLocal(row); else if (removedId) timesheets.removeLocal(removedId); }}
        onError={(m) => toast(m, 'error')} />
    </div>
  );
}

/**
 * What each scene and each shoot day costs, read from the breakdown's elements (the figure entered, or the
 * category's default). An element used in several scenes is paid once, so its cost is split across them and the
 * scenes add up to the whole (`lib/studio/scene-cost.ts`).
 */
function SceneCostSection() {
  const { project, scenes } = useStudio();
  const bd = useBreakdown(project.id);
  const waiting = useLoadingHold(bd.status === 'loading');
  const costs = useMemo(() => sceneCosts({
    scenes: scenes.rows.map((r) => ({ id: r.id, shoot_day: r.shoot_day ?? null })),
    categories: bd.categories.rows, elements: bd.elements.rows, tags: bd.tags.rows,
  }), [scenes.rows, bd.categories.rows, bd.elements.rows, bd.tags.rows]);

  if (waiting) return <Skeleton label="Loading scene costs" height={96} radius="md" />;
  const label = (d: number | null) => (d === null ? 'Not scheduled' : `Day ${d}`);
  const anyTagged = scenes.rows.some((r) => (costs.byScene.get(r.id)?.elements ?? 0) > 0);

  return (
    <section aria-labelledby="money-scenes" className={s.stack} style={{ gap: 12 }}>
      <h3 id="money-scenes" className={s.panelTitle} style={{ marginBottom: 0 }}><DollarSign size={14} /> Cost by scene and day</h3>
      {bd.status === 'error' ? (
        <p className={s.hint} role="alert">Couldn’t read the breakdown{bd.error ? `: ${bd.error}` : ''}. The costs below would be wrong, so none are shown. Reload to try again.</p>
      ) : (
        <>
          {!anyTagged ? (
            <p className={s.hint}>Nothing in this script is tagged with a breakdown element yet. Tag props, wardrobe and the rest in the Breakdown and each scene gets a cost here.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <caption className="sr-only">Each shoot day and its scenes with what they cost</caption>
              <thead>
                <tr className={s.hint} style={{ textAlign: 'left' }}>
                  <th scope="col" style={{ padding: 6, fontWeight: 400 }}>Day / scene</th>
                  <th scope="col" style={{ padding: 6, fontWeight: 400, textAlign: 'right' }}>Cost</th>
                  <th scope="col" style={{ padding: 6, fontWeight: 400 }}>Notes</th>
                </tr>
              </thead>
              {costs.byDay.map((d) => (
                <tbody key={String(d.day)}>
                  <tr style={{ borderTop: '1px solid rgba(var(--ink-rgb), 0.12)' }}>
                    <th scope="rowgroup" style={{ padding: 6, textAlign: 'left' }}>{label(d.day)} · {d.scenes} scene{d.scenes === 1 ? '' : 's'}</th>
                    <td style={{ padding: 6, textAlign: 'right', fontWeight: 600 }}>{money(d.total)}</td>
                    <td style={{ padding: 6 }} className={s.hint}>{costNote(d.estimated, d.unpriced)}</td>
                  </tr>
                  {scenes.rows.filter((r) => (r.shoot_day ?? null) === d.day).map((r) => {
                    const c = costs.byScene.get(r.id)!;
                    return (
                      <tr key={r.id} style={{ borderTop: '1px solid var(--hairline)' }}>
                        <td style={{ padding: '6px 6px 6px 16px' }}>{r.scene_number != null ? `${r.scene_number}. ` : ''}{r.heading ?? 'Scene'}</td>
                        <td style={{ padding: 6, textAlign: 'right' }} title={c.shared > 0 ? `${money(c.own)} its own, ${money(c.shared)} its share of things used in other scenes too` : undefined}>{c.elements > 0 ? money(c.total) : '—'}</td>
                        <td style={{ padding: 6 }} className={s.hint}>{c.elements === 0 ? 'nothing tagged' : [c.shared > 0 ? `incl. ${money(c.shared)} shared` : '', costNote(c.estimated, c.unpriced)].filter(Boolean).join(' · ')}</td>
                      </tr>
                    );
                  })}
                </tbody>
              ))}
            </table>
          )}
          {(costs.projectTotal > 0 || bd.elements.rows.length > 0) && (
            <p className={s.hint}>
              The scenes above add up to {money(costs.placed)}.
              {costs.elsewhere > 0 ? ` Another ${money(costs.elsewhere)} sits in other scripts' scenes.` : ''}
              {costs.unplaced > 0 ? ` Another ${money(costs.unplaced)} is on elements not tagged in any scene.` : ''}
              {' '}Project total {money(costs.projectTotal)}. Something used in several scenes is split between them, so nothing is counted twice.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function SpendSection({ lines, vendors, rows, onChange, onVendor }: {
  lines: BudgetItem[]; vendors: Vendor[]; rows: Expense[];
  onChange: (row: Expense | null, removedId?: string) => void; onVendor: (v: Vendor) => void;
}) {
  const { project } = useStudio();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [form, setForm] = useState({ description: '', amount: '', line: '', vendor: '', newVendor: '', status: 'committed', po: '', date: today() });
  const [busy, setBusy] = useState(false);
  const lineName = new Map(lines.map((l) => [l.id, l.description ? `${l.category}: ${l.description}` : l.category]));
  const vendorName = new Map(vendors.map((v) => [v.id, v.name]));
  const named = useLinkedRecordCounts('vendor_id');

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!form.description.trim() || !Number.isFinite(amount) || amount < 0) return;
    setBusy(true);
    try {
      let vendorId = form.vendor || null;
      if (form.vendor === '__new' && form.newVendor.trim()) {
        const v = await studio.addVendor(project.id, { name: form.newVendor });
        onVendor(v);
        vendorId = v.id;
      } else if (form.vendor === '__new') vendorId = null;
      onChange(await studio.addExpense(project.id, {
        description: form.description.trim(), amount, budget_item_id: form.line || null, vendor_id: vendorId,
        status: form.status, po_number: form.po.trim() || null, spent_on: form.date,
      }));
      setForm((f) => ({ ...f, description: '', amount: '', po: '', newVendor: '', vendor: vendorId ?? '' }));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Couldn’t add the spend', 'error');
    } finally {
      setBusy(false);
    }
  };

  const markPaid = async (x: Expense) => {
    const origin = undoOrigin();
    try {
      onChange(await studio.updateExpense(x.id, { status: 'paid' }));
      pushUndo(`Marked “${x.description}” paid`, async () => { onChange(await studio.updateExpense(x.id, { status: x.status })); }, origin, undefined, async () => { onChange(await studio.updateExpense(x.id, { status: 'paid' })); });
    }
    catch (err) { toast(err instanceof Error ? err.message : 'Couldn’t update', 'error'); }
  };
  const remove = async (x: Expense) => {
    if (!(await confirm(`Remove “${x.description}” (${money(Number(x.amount))})? Ctrl/⌘ Z brings it back.`))) return;
    try { await undoableDelete({ label: `Removed “${x.description}”`, sources: [{ table: 'expenses', column: 'id', value: x.id }], remove: () => studio.deleteExpense(x.id), after: () => onChange(x), redoAfter: () => onChange(null, x.id) }); onChange(null, x.id); }
    catch (err) { toast(err instanceof Error ? err.message : 'Couldn’t remove it', 'error'); }
  };

  return (
    <Section id="money-spend" icon={<Store size={14} />} title="Spend" aside="· purchase orders and payments">
      <InlineAdd onSubmit={add} label="Add spend">
        <label className={s.stack} style={{ gap: 4, gridColumn: '1 / -1' }}><span className={s.hint}>What for</span>
          <Input size="sm" value={form.description} maxLength={300} required onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Lens package, 3 days" /></label>
        <label className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Amount ($)</span>
          <Input size="sm" type="number" min={0} step="0.01" required value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} /></label>
        <label className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Budget line</span>
          <Select size="sm" value={form.line} onChange={(e) => setForm({ ...form, line: e.target.value })}>
            <option value="">Not charged to a line</option>
            {lines.map((l) => <option key={l.id} value={l.id}>{lineName.get(l.id)}</option>)}
          </Select></label>
        <label className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Vendor</span>
          <Select size="sm" value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })}>
            <option value="">No vendor</option>
            {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            <option value="__new">+ New vendor…</option>
          </Select></label>
        {form.vendor === '__new' && (<>
          <label className={s.stack} style={{ gap: 4 }}><span className={s.hint}>New vendor name</span>
            <Input size="sm" value={form.newVendor} maxLength={200} onChange={(e) => setForm({ ...form, newVendor: e.target.value })} /></label>
        </>)}
        <label className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Status</span>
          <Select size="sm" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="committed">Committed (PO out)</option>
            <option value="paid">Paid</option>
          </Select></label>
        <label className={s.stack} style={{ gap: 4 }}><span className={s.hint}>PO number</span>
          <Input size="sm" value={form.po} maxLength={40} onChange={(e) => setForm({ ...form, po: e.target.value })} /></label>
        <label className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Date</span>
          <Input size="sm" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></label>
        <Button type="submit" variant="primary" size="sm" disabled={busy || !form.description.trim() || form.amount === ''}><Plus size={12} /> Add spend</Button>
      </InlineAdd>
      {rows.length === 0 ? (
        <p className={s.hint}>Nothing spent yet.</p>
      ) : (
        <RecordList>
          {rows.map((x) => (
            <PillZone key={x.id} descriptor={{ module: 'studio', title: x.description, fields: [{ label: 'Amount', value: money(Number(x.amount)) }, { label: 'Status', value: x.status === 'paid' ? 'Paid' : 'Committed', color: x.status === 'paid' ? 'var(--ok)' : undefined }], actions: [
              ...(x.status !== 'paid' ? [{ id: `mark-paid-${x.id}`, slot: 'create' as const, label: 'Mark paid', onClick: () => void markPaid(x) }] : []),
              { id: `remove-spend-${x.id}`, slot: 'more', label: 'Remove spend', onClick: () => void remove(x) },
            ] }}>
            <RecordCard title={x.description} meta={[x.spent_on, x.vendor_id ? vendorName.get(x.vendor_id) : null, x.budget_item_id ? lineName.get(x.budget_item_id) : 'no line', x.po_number].filter(Boolean).join(' · ')}>
              <span style={{ fontFamily: 'var(--mono)', fontSize: 13 }}>{money(Number(x.amount))}</span>
              <span className={s.hint} style={{ color: x.status === 'paid' ? 'var(--ok)' : undefined }}>{x.status === 'paid' ? 'Paid' : 'Committed'}</span>
              {x.status !== 'paid' && <Button type="button" variant="quiet" size="sm" onClick={() => void markPaid(x)}><Check size={12} /> Mark paid</Button>}
              <Button type="button" variant="ghost" size="sm" aria-label={`Remove ${x.description}`} onClick={() => void remove(x)}><Trash2 size={12} /></Button>
            </RecordCard>
            </PillZone>
          ))}
        </RecordList>
      )}
      {named.failed && vendors.length > 0 && <p className={s.hint} role="alert" style={{ color: 'var(--warn)' }}>Couldn’t read the production records, so the records naming each vendor are not shown.</p>}
      {vendors.some((v) => named.byId.has(v.id)) && (
        <ul aria-label="Vendors named in the production records" className={s.stack} style={{ gap: 6, listStyle: 'none', margin: 0, padding: 0 }}>
          {vendors.filter((v) => named.byId.has(v.id)).map((v) => (
            <li key={v.id} className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>{v.name}</span>
              <LinkedRecords name={v.name} counts={named.byId.get(v.id)} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function HoursSection({ rows, canShape, userId, nameOf, onChange, onError }: {
  rows: Timesheet[]; canShape: boolean; userId: string; nameOf: Map<string, string>;
  onChange: (row: Timesheet | null, removedId?: string) => void; onError: (m: string) => void;
}) {
  const { project } = useStudio();
  const [date, setDate] = useState(today());
  const [hours, setHours] = useState('');
  const [note, setNote] = useState('');
  const [rates, setRates] = useState<Record<string, string>>({});

  const log = async (e: React.FormEvent) => {
    e.preventDefault();
    const h = Number(hours);
    if (!(h > 0 && h <= 24)) return;
    try { onChange(await studio.logHours(project.id, date, h, note)); setHours(''); setNote(''); }
    catch (err) { onError(err instanceof Error ? err.message : 'Couldn’t log the hours'); }
  };
  const decide = async (t: Timesheet, status: 'approved' | 'rejected') => {
    const raw = rates[t.id] ?? (t.rate != null ? String(t.rate) : '');
    const rate = raw.trim() === '' ? null : Number(raw);
    try { onChange(await studio.decideTimesheet(t.id, status, status === 'approved' && rate != null && Number.isFinite(rate) ? rate : undefined)); }
    catch (err) { onError(err instanceof Error ? err.message : 'Couldn’t update'); }
  };
  const remove = async (t: Timesheet) => {
    try { await undoableDelete({ label: 'Removed a timesheet', sources: [{ table: 'timesheets', column: 'id', value: t.id }], remove: () => studio.deleteTimesheet(t.id), after: () => onChange(t), redoAfter: () => onChange(null, t.id) }); onChange(null, t.id); }
    catch (err) { onError(err instanceof Error ? err.message : 'Couldn’t remove it'); }
  };

  const pending = rows.filter((t) => t.status === 'submitted');

  return (
    <Section id="money-hours" icon={<Clock size={14} />} title={canShape ? 'Timesheets' : 'Your hours'} aside={canShape && pending.length > 0 ? `· ${pending.length} to approve` : undefined}>
      <form onSubmit={log} className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'end' }}>
        <label className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Day</span>
          <Input size="sm" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        <label className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Hours</span>
          <Input size="sm" type="number" min={0.25} max={24} step={0.25} value={hours} onChange={(e) => setHours(e.target.value)} style={{ width: 90 }} /></label>
        <label className={s.stack} style={{ gap: 4, flex: '1 1 200px' }}><span className={s.hint}>Note (optional)</span>
          <Input size="sm" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} placeholder="Prep day, wrap-out…" /></label>
        <Button type="submit" variant="primary" size="sm" disabled={!(Number(hours) > 0)}><Plus size={12} /> Log my hours</Button>
      </form>
      {rows.length === 0 ? (
        <p className={s.hint}>{canShape ? 'No hours yet.' : 'No hours yet.'}</p>
      ) : (
        <RecordList>
          {rows.map((t) => {
            const who = t.user_id === userId ? 'You' : (t.user_id ? nameOf.get(t.user_id) ?? 'Crew' : 'Deleted account');
            return (
              <PillZone key={t.id} descriptor={{ module: 'studio', title: `${who} · ${t.work_date}`, fields: [{ label: 'Hours', value: `${Number(t.hours)}h` }, { label: 'Status', value: t.status === 'approved' ? 'Approved' : t.status === 'rejected' ? 'Rejected' : 'Waiting for approval', color: t.status === 'approved' ? 'var(--ok)' : t.status === 'rejected' ? 'var(--danger)' : undefined }], actions: canShape && t.status === 'submitted' ? [
                { id: `approve-hours-${t.id}`, slot: 'create' as const, label: 'Approve hours', onClick: () => void decide(t, 'approved') },
                { id: `reject-hours-${t.id}`, slot: 'more' as const, label: 'Reject hours', onClick: () => void decide(t, 'rejected') },
              ] : [] }}>
              <li className={s.panel} style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ flex: '1 1 200px' }}>
                  <span style={{ fontSize: 13 }}>{who} · {t.work_date} · {Number(t.hours)}h</span>
                  {t.note && <span className={s.hint} style={{ display: 'block' }}>{t.note}</span>}
                </span>
                <span className={s.hint} style={{ color: t.status === 'approved' ? 'var(--ok)' : t.status === 'rejected' ? 'var(--danger)' : undefined }}>
                  {t.status === 'approved' ? `Approved${t.rate != null ? ` · ${money(Number(t.rate))}/h = ${money(Number(t.rate) * Number(t.hours))}` : ' · no rate'}` : t.status === 'rejected' ? 'Rejected' : 'Waiting for approval'}
                </span>
                {canShape && t.status === 'submitted' && (
                  <>
                    <Input size="sm" type="number" min={0} step="0.01" placeholder="Rate $/h" aria-label={`Hourly rate for ${who} on ${t.work_date}`}
                      value={rates[t.id] ?? (t.rate != null ? String(t.rate) : '')} onChange={(e) => setRates((r) => ({ ...r, [t.id]: e.target.value }))} style={{ width: 100 }} />
                    <Button type="button" variant="quiet" size="sm" onClick={() => void decide(t, 'approved')}><Check size={12} /> Approve</Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => void decide(t, 'rejected')}><X size={12} /> Reject</Button>
                  </>
                )}
                {(canShape || (t.user_id === userId && t.status === 'submitted')) && (
                  <Button type="button" variant="ghost" size="sm" aria-label={`Remove ${who}’s hours on ${t.work_date}`} onClick={() => void remove(t)}><Trash2 size={12} /></Button>
                )}
              </li>
              </PillZone>
            );
          })}
        </RecordList>
      )}
    </Section>
  );
}
