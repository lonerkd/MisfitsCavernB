'use client';

import React, { useMemo, useState } from 'react';
import { Receipt, Plus, Trash2 } from 'lucide-react';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { NeedsCapability } from '@/components/roles/NeedsCapability';
import { studio } from '@/lib/studio';
import { approvedPoTotal } from '@/lib/studio/po-totals';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { LinkField, useLinkTargets } from './RecordLinks';
import { linkedName } from '@/lib/studio/record-links';
import { useStudio } from '../StudioContext';
import { useLoad } from '@/lib/hooks/useLoad';
import { ErrorBar } from '../ui';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { FilterBar } from '@/components/ui/FilterBar';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

type PoEntry = { id: string; vendor_id?: string | null; budget_item_id?: string | null; poNumber: string; vendor: string; department: string; amount: string; status: 'draft' | 'approved' | 'paid' };

const STATUSES: PoEntry['status'][] = ['draft', 'approved', 'paid'];

export function PoView() {
  const { project } = useStudio();
  const caps = useMyCapabilities(project.id);
  const seesMoney = caps.can('budget.read');
  const runsMoney = caps.can('budget.write');
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('purchaseOrders');
  const [draft, setDraft] = useState<Omit<PoEntry, 'id'>>({
    poNumber: '',
    vendor: '',
    department: '',
    amount: '',
    status: 'draft',
  });
  const [filter, setFilter] = useState<'all' | PoEntry['status']>('all');
  // The vendors and budget lines a PO links to (a PO names a real vendor and the line it spends, so the budget can follow it).
  const links = useLinkTargets({ money: seesMoney });

  // The budget, to read its total. Read through RLS; a failed read is said (never a budget of $0) and does not block the PO list.
  const budget = useLoad(seesMoney ? project.id : null, async () => ({ projectId: project.id, lines: await studio.listBudgetLines(project.id) }));
  const budgetLines = budget.data?.projectId === project.id ? budget.data.lines : null;

  const filtered = useMemo(() => (filter === 'all' ? shown : shown.filter((i) => i.status === filter)), [shown, filter]);

  const add = async () => {
    if (!draft.vendor.trim()) return;
    if (!(await save([...items, { ...draft, id: `po-${Date.now()}` }]))) return;
    setDraft({ poNumber: '', vendor: '', vendor_id: null, department: '', budget_item_id: null, amount: '', status: 'draft' });
  };

  const updateStatus = async (id: string, status: PoEntry['status']) => {
    await save(items.map((i) => (i.id === id ? { ...i, status } : i)));
  };

  const total = items.reduce((a, b) => a + (parseFloat(b.amount) || 0), 0);
  const committed = approvedPoTotal(items);
  const budgetTotal = budgetLines?.reduce((a, b) => a + (Number(b.amount) || 0), 0);

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<Receipt size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.po} title="Purchase orders" purpose="Purchase orders: vendor, amount and whether it is approved or paid." summary={<>{items.length} POs · ${total.toFixed(2)} total{seesMoney && (
        <span style={{ display: 'block' }}>Approved or paid POs: ${committed.toFixed(2)} against the budget&apos;s {budgetTotal === undefined ? (budget.error ? 'total (not read)' : 'total…') : `$${budgetTotal.toFixed(2)}`}</span>
      )}</>} actions={<FilterBar label="Filter by status" groups={[{ name: 'Status', value: filter, onChange: setFilter, options: (['all', ...STATUSES] as const).map((st) => ({ value: st, label: st === 'all' ? 'All' : st, count: st === 'all' ? shown.length : shown.filter((i) => i.status === st).length })) }]} />} />

      {!!budget.error && <ErrorBar message="Could not read the budget, so its total is not shown." onRetry={budget.reload} />}
      {!caps.loading && !seesMoney && (
        <NeedsCapability className={s.hint} projectId={project.id} capability="budget.read" lead="Purchase orders are held by the people who run the money." />
      )}
      {seesMoney && !runsMoney && (
        <NeedsCapability className={s.hint} projectId={project.id} capability="budget.write" lead="You can read these. Adding and changing them is for the people who run the money." />
      )}
      {runsMoney && (canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label className={s.field} style={{ flex: '0 0 100px' }}>
            <span className={s.label}>PO #</span>
            <Input size="sm" value={draft.poNumber} onChange={(e) => setDraft({ ...draft, poNumber: e.target.value })} placeholder="PO-001" />
          </label>
          <LinkField label="Vendor" options={links.vendors} id={draft.vendor_id} text={draft.vendor} placeholder="Rental house" otherLabel="A vendor not in the budget yet…"
            onChange={(n) => setDraft({ ...draft, vendor_id: n.id, vendor: n.text })} />
          <LinkField label="Budget line" options={links.budgetLines} id={draft.budget_item_id} text={draft.department} placeholder="Camera" otherLabel="A department with no line yet…" flex="1 1 140px"
            onChange={(n) => setDraft({ ...draft, budget_item_id: n.id, department: n.id ? (links.budgetLineById.get(n.id)?.hint ?? n.text) : n.text })} />
          <label className={s.field} style={{ flex: '0 0 100px' }}>
            <span className={s.label}>Amount</span>
            <Input size="sm" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} placeholder="1500" />
          </label>
          <Button variant="primary" size="sm" onClick={add} disabled={!draft.vendor.trim()}>
            <Plus size={12} /> Add
          </Button>
        </div>
      </div>
      ) : <ReadOnlyNote reason={readOnlyReason} />)}

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {filtered.map((p) => (
          <li key={p.id} className={s.panel} style={{ padding: 12 }}>
            <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              {p.poNumber && <span className={s.tagText}>{p.poNumber}</span>}
              <span style={{ fontWeight: 600, flex: 1, minWidth: 0 }}>{linkedName(p.vendor_id, p.vendor, links.vendorById)}</span>
              {linkedName(p.budget_item_id, p.department, links.budgetLineById) && <span className={s.hint}>{linkedName(p.budget_item_id, p.department, links.budgetLineById)}</span>}
              <span className={s.hint}>${parseFloat(p.amount || '0').toFixed(2)}</span>
              <SteppedDisc compact label={`Status of ${p.poNumber || p.vendor}`} value={p.status} disabled={!runsMoney || !canWrite}
                options={STATUSES.map((st) => ({ value: st, label: st }))} onChange={(st) => updateStatus(p.id, st)} />
              {runsMoney && canWrite && (
                <Button variant="quiet" size="sm" onClick={() => remove(p.id)} title="Delete">
                  <Trash2 size={12} />
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}
    </div>
  );
}
