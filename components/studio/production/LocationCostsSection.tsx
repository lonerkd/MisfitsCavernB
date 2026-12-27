'use client';

import React, { useMemo, useState } from 'react';
import { MapPin } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import { money, useProjectLocations } from '@/lib/studio';
import { locationCostPlan } from '@/lib/studio/location-costs';
import { syncLocationLines } from '@/lib/supabase/budget-locations';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { useStudio } from '../StudioContext';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';

/**
 * Location costs on the budget: what each place on Locations costs, written to Money as one `Locations · name` line each,
 * filed under 2400 Locations. A place with no cost is named here and never written as a free line.
 */
export function LocationCostsSection({ onChange }: { onChange: () => void }) {
  const { project, userId } = useStudio();
  const caps = useMyCapabilities(project.id);
  const { toast } = useToast();
  const places = useProjectLocations(project.id);
  const [busy, setBusy] = useState(false);
  const plan = useMemo(() => locationCostPlan(places.rows.map((p) => ({ name: p.name, cost: p.cost }))), [places.rows]);

  if (places.rows.length === 0) return null;

  const write = async () => {
    if (busy) return;
    setBusy(true);
    const origin = undoOrigin();
    try {
      const r = await syncLocationLines(project.id, userId, plan);
      if (r.undo) { const undo = r.undo; pushUndo('Wrote the location costs to the budget', async () => { await undo(); onChange(); }, origin); }
      toast(r.added + r.updated + r.removed === 0
        ? 'The location lines already match Locations.'
        : `Location lines: ${r.added} added, ${r.updated} updated, ${r.removed} removed.${r.undo ? ' Ctrl/⌘ Z puts the budget back.' : ''}`, 'success');
      onChange();
    } catch (err) { toast((err as { message?: string })?.message || 'Couldn’t write the location lines.', 'error'); }
    finally { setBusy(false); }
  };

  return (
    <section aria-label="Location costs" className={s.stack} style={{ gap: 12 }} data-testid="location-costs">
      <ToolHeader icon={<MapPin />} eyebrow="Money" title="Location costs"
        purpose="What each place costs, from Locations, as budget lines."
        summary={<>{money(plan.total)} across {plan.lines.length} place{plan.lines.length === 1 ? '' : 's'}</>}
        actions={caps.can('budget.write')
          ? <Button variant="quiet" size="sm" onClick={write} disabled={busy} isLoading={busy}>{busy ? 'Writing…' : 'Write to the budget'}</Button>
          : undefined} />
      {plan.lines.length === 0
        ? <p className={s.hint}>No place has a cost yet. Add one on Locations and it can be written here.</p>
        : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <caption className="sr-only">Each place with a cost</caption>
            <thead><tr className={s.hint} style={{ textAlign: 'left' }}>
              <th scope="col" style={{ padding: 6, fontWeight: 400 }}>Place</th>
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
