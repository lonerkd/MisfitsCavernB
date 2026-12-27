'use client';

import React, { useMemo, useState } from 'react';
import { Wrench } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import { money } from '@/lib/studio';
import { useSettingsList } from './useSettingsList';
import { gearCostPlan } from '@/lib/studio/gear-costs';
import { syncGearLines } from '@/lib/supabase/budget-gear';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { useStudio } from '../StudioContext';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';

/**
 * Equipment rental on the budget: what each item on the Gear list costs to rent, written to Money as one `Equipment · item` line each,
 * filed under 2300 Equipment. An item with no cost is named here and never written as a free line.
 */
export function GearCostsSection({ onChange }: { onChange: () => void }) {
  const { project, userId } = useStudio();
  const caps = useMyCapabilities(project.id);
  const { toast } = useToast();
  const gear = useSettingsList('gear', { find: false });
  const [busy, setBusy] = useState(false);
  const plan = useMemo(() => gearCostPlan(gear.items.map((g) => ({ name: g.item, cost: g.cost ?? null }))), [gear.items]);

  if (gear.items.length === 0) return null;

  const write = async () => {
    if (busy) return;
    setBusy(true);
    const origin = undoOrigin();
    try {
      const r = await syncGearLines(project.id, userId, plan);
      if (r.undo) { const undo = r.undo; pushUndo('Wrote the equipment costs to the budget', async () => { await undo(); onChange(); }, origin); }
      toast(r.added + r.updated + r.removed === 0
        ? 'The equipment lines already match the Gear list.'
        : `Equipment lines: ${r.added} added, ${r.updated} updated, ${r.removed} removed.${r.undo ? ' Ctrl/⌘ Z puts the budget back.' : ''}`, 'success');
      onChange();
    } catch (err) { toast((err as { message?: string })?.message || 'Couldn’t write the equipment lines.', 'error'); }
    finally { setBusy(false); }
  };

  return (
    <section aria-label="Equipment rental" className={s.stack} style={{ gap: 12 }} data-testid="gear-costs">
      <ToolHeader icon={<Wrench />} eyebrow="Money" title="Equipment rental"
        purpose="What each item on the Gear list costs to rent, as budget lines."
        summary={<>{money(plan.total)} across {plan.lines.length} item{plan.lines.length === 1 ? '' : 's'}</>}
        actions={caps.can('budget.write')
          ? <Button variant="quiet" size="sm" onClick={write} disabled={busy} isLoading={busy}>{busy ? 'Writing…' : 'Write to the budget'}</Button>
          : undefined} />
      {plan.lines.length === 0
        ? <p className={s.hint}>No item has a rental cost yet. Add one on the Gear list and it can be written here.</p>
        : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <caption className="sr-only">Each item with a rental cost</caption>
            <thead><tr className={s.hint} style={{ textAlign: 'left' }}>
              <th scope="col" style={{ padding: 6, fontWeight: 400 }}>Item</th>
              <th scope="col" style={{ padding: 6, fontWeight: 400, textAlign: 'right' }}>Cost</th>
            </tr></thead>
            <tbody>{plan.lines.map((l) => (
              <tr key={l.category} style={{ borderTop: '1px solid var(--hairline)' }}>
                <td style={{ padding: 6 }}>{l.name}</td>
                <td style={{ padding: 6, textAlign: 'right' }}>{money(l.amount)}</td>
              </tr>
            ))}</tbody>
          </table>
        )}
      {plan.unpriced.length > 0 && <p className={s.hint}>No cost yet: {plan.unpriced.join(', ')}. They are not written as free.</p>}
    </section>
  );
}
