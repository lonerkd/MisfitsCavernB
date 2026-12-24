'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Landmark } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { money, type BudgetItem } from '@/lib/studio';
import { creditForLines, estimatedTax } from '@/lib/studio/tax';
import { addFringe } from '@/lib/supabase/budget-fringes';
import { useLoad } from '@/lib/hooks/useLoad';
import { ErrorBar } from '../ui';
import { listTaxProfiles, setProjectCurrency, syncCreditLine, type TaxProfile } from '@/lib/supabase/tax-profiles';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { useStudio } from '../StudioContext';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';

const CURRENCIES = ['CAD', 'USD', 'EUR', 'GBP', 'AUD', 'JPY'];

/**
 * Currency and tax (money slice 4). The project's currency is the one every total is read in; a line written in another
 * carries the fx rate stored when it was written, and its plan converts at that rate. Tax profiles are jurisdiction
 * rates a project adopts instead of typing them from memory: a tax becomes one of the project's own fringes, and a
 * credit is computed on its basis (the Alberta credit is on labour) and written as a negative line.
 */
export function TaxSection({ lines, projectCurrency, onCurrency, onChange }: {
  lines: BudgetItem[];
  projectCurrency: string;
  onCurrency: (code: string) => void;
  onChange: () => void;
}) {
  const { project, userId } = useStudio();
  const caps = useMyCapabilities(project.id);
  const canWrite = caps.can('budget.write');
  const { toast } = useToast();
  const profileRead = useLoad('tax-profiles', listTaxProfiles);
  const profiles = profileRead.data;
  const [busy, setBusy] = useState<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  const changeCurrency = async (code: string) => {
    if (code === projectCurrency) return;
    try { await setProjectCurrency(project.id, code); onCurrency(code); toast(`Project currency is now ${code}.`, 'success'); }
    catch (err) { toast((err as { message?: string })?.message || 'Could not change the currency.', 'error'); }
  };

  const adoptTax = async (p: TaxProfile) => {
    setBusy(p.id);
    try {
      await addFringe(project.id, userId, p.name, Number(p.percent), null);
      toast(`${p.name} is now one of your fringes — tick it on the lines it applies to.`, 'success');
      onChange();
    } catch (err) { toast((err as { message?: string })?.message || 'Could not adopt this profile.', 'error'); }
    finally { if (mounted.current) setBusy(null); }
  };

  const like = (p: TaxProfile) => ({
    name: p.name,
    kind: p.kind as 'tax' | 'credit',
    basis: p.basis as 'all_lines' | 'labour',
    percent: Number(p.percent),
  });

  const writeCredit = async (p: TaxProfile) => {
    const credit = creditForLines(lines, like(p));
    setBusy(p.id);
    try {
      const r = await syncCreditLine(project.id, userId, p.name, credit);
      toast(r === 'none' ? 'The credit line already matches the labour.'
        : r === 'removed' ? 'The credit line is gone — there is no eligible labour.'
        : `Credit line ${r}: ${money(credit)} back on the labour.`, 'success');
      onChange();
    } catch (err) { toast((err as { message?: string })?.message || 'Could not write the credit line.', 'error'); }
    finally { if (mounted.current) setBusy(null); }
  };

  return (
    <section aria-label="Currency and tax" className={s.stack} style={{ gap: 12 }}>
      <ToolHeader icon={<Landmark size={16} />} eyebrow="Money" title="Currency & tax"
        purpose="The currency the budget is kept in, and the jurisdiction rates that apply to it." />
      <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <label htmlFor="project-currency" style={{ fontSize: 12 }}>Project currency</label>
        <Select id="project-currency" size="sm" style={{ width: 110 }} value={projectCurrency}
          disabled={!canWrite} onChange={(e) => void changeCurrency(e.target.value)}>
          {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
        <span className={s.hint} style={{ margin: 0 }}>Every total is read in it. A line written in another currency converts at the rate stored on the line.</span>
      </div>
      {!!profileRead.error && <ErrorBar message="Could not read the tax profiles." onRetry={profileRead.reload} />}
      {profiles && profiles.length > 0 && (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {profiles.map((p) => {
            const credit = p.kind === 'credit' ? creditForLines(lines, like(p)) : 0;
            const estimate = p.kind === 'tax' ? estimatedTax(lines, like(p)) : 0;
            return (
              <li key={p.id} className={s.panel} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', flexWrap: 'wrap' }}>
                <span style={{ flex: 1, minWidth: 0, fontSize: 12 }}>
                  {p.name}
                  <span className={s.hint} style={{ margin: '0 0 0 6px' }}>
                    {p.jurisdiction} · {Number(p.percent)}% {p.kind === 'credit' ? (p.basis === 'labour' ? 'back on labour' : 'back on spend') : 'on spend'}
                  </span>
                </span>
                {p.kind === 'tax' ? (
                  <>
                    <span className={s.hint} style={{ margin: 0, fontSize: 11 }}>≈ {money(estimate)} if applied to every line</span>
                    {canWrite && <Button type="button" variant="quiet" size="sm" disabled={busy === p.id} onClick={() => void adoptTax(p)}>Add as a fringe</Button>}
                  </>
                ) : (
                  <>
                    <span className={s.hint} style={{ margin: 0, fontSize: 11 }}>{credit > 0 ? `${money(credit)} back on the labour so far` : 'No eligible labour yet'}</span>
                    {canWrite && <Button type="button" variant="quiet" size="sm" disabled={busy === p.id || credit <= 0} onClick={() => void writeCredit(p)}>Write the credit line</Button>}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {profiles && profiles.length === 0 && <p className={s.hint} style={{ margin: 0 }}>No tax profiles are loaded.</p>}
    </section>
  );
}
