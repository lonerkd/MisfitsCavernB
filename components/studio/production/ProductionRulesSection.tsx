'use client';

import { useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { INDUSTRY_RULES, effectiveRules, type PartialIndustryRules } from '@/lib/industry/rules';
import { useProject } from '@/lib/os';
import { patchProjectSettings } from '@/lib/supabase/progress';
import { useStudio } from '../StudioContext';
import type { ProjectSettings } from '@/lib/types/settings';

/** Owner-only inline editor for per-project industry rule overrides. Non-owners see the effective values, read-only. */
export function ProductionRulesSection() {
  const { project, isOwner } = useStudio();
  const { refreshProject } = useProject();
  const { toast } = useToast();
  const saved = (project.settings as ProjectSettings | null)?.industry_rules ?? null;
  const effective = effectiveRules(saved);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<PartialIndustryRules>({});
  const [busy, setBusy] = useState(false);

  const startEdit = () => {
    setDraft({ ...effective });
    setEditing(true);
  };

  const cancel = () => { setDraft({}); setEditing(false); };

  const save = async () => {
    setBusy(true);
    try {
      // Strip values that equal the global default so the stored object stays minimal.
      const patch: PartialIndustryRules = {};
      for (const [k, v] of Object.entries(draft)) {
        const key = k as keyof typeof INDUSTRY_RULES;
        if (typeof v === 'number' && v !== INDUSTRY_RULES[key]) (patch as Record<string, number>)[key] = v;
      }
      await patchProjectSettings(project.id, { industry_rules: Object.keys(patch).length ? patch : undefined });
      await refreshProject(project.id);
      setEditing(false);
      toast('Production rules saved', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save', 'error');
    } finally {
      setBusy(false);
    }
  };

  const reset = async () => {
    setBusy(true);
    try {
      await patchProjectSettings(project.id, { industry_rules: undefined });
      await refreshProject(project.id);
      setEditing(false);
      toast('Reset to guild defaults', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not reset', 'error');
    } finally {
      setBusy(false);
    }
  };

  const field = (key: keyof typeof INDUSTRY_RULES, label: string, unit: string) => {
    const value = editing ? (draft[key] ?? effective[key]) : effective[key];
    const isOverridden = saved?.[key] !== undefined && saved[key] !== INDUSTRY_RULES[key];
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <label style={{ flex: '1 1 180px', fontSize: 13 }}>
          {label}
          {isOverridden && !editing && <span aria-label="overridden from guild default" style={{ marginLeft: 4, fontSize: 11, opacity: 0.6 }}>*</span>}
        </label>
        {editing ? (
          <Input
            type="number"
            min={0}
            step={1}
            value={value}
            onChange={(e) => setDraft((d) => ({ ...d, [key]: Number(e.target.value) }))}
            style={{ width: 88 }}
            aria-label={label}
            size="sm"
          />
        ) : (
          <span style={{ fontSize: 13, tabularNums: true } as React.CSSProperties}>{value}</span>
        )}
        <span style={{ fontSize: 12, opacity: 0.6 }}>{unit}</span>
      </div>
    );
  };

  const hasOverrides = saved && Object.keys(saved).length > 0;

  return (
    <details style={{ marginTop: 8 }}>
      <summary style={{ cursor: 'pointer', fontSize: 13, userSelect: 'none' }}>
        Production rules{hasOverrides ? ' *' : ''}
      </summary>
      <div style={{ paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {field('turnaroundHours', 'Turnaround', 'h')}
        {field('mealAfterHours', 'First meal after', 'h')}
        {field('mealPenaltyGraceMinutes', 'Meal penalty grace', 'min')}
        {field('mealPenaltyPeriodMinutes', 'Penalty period', 'min')}
        {field('mealPenaltyAmount', 'Penalty per person', 'USD')}
        {hasOverrides && !editing && <p style={{ fontSize: 11, opacity: 0.6, margin: 0 }}>* overridden from guild default</p>}
        {isOwner && (
          <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
            {editing ? (
              <>
                <Button size="sm" variant="primary" onClick={() => void save()} disabled={busy}>Save</Button>
                <Button size="sm" variant="ghost" onClick={cancel} disabled={busy}>Cancel</Button>
                {hasOverrides && <Button size="sm" variant="ghost" onClick={() => void reset()} disabled={busy}>Reset to defaults</Button>}
              </>
            ) : (
              <Button size="sm" variant="ghost" onClick={startEdit}>Edit rules</Button>
            )}
          </div>
        )}
      </div>
    </details>
  );
}
