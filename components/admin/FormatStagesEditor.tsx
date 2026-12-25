'use client';

// The stages a format adds inside its five phases, on Admin › Formats (`project_formats.stages`): their names, the phase each
// sits in, the milestones that close it and their order. It edits the pack's draft; the pack's own Save stores them, and
// `checkStages` (lib/formats/check) says what is wrong.

import React from 'react';
import { MAX_STAGES, stageMilestones } from '@/lib/formats/check';
import { PHASES, type FormatStage, type Phase } from '@/lib/os/phases';
import type { MilestoneRule } from '@/lib/os/rules/milestones';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useConfirm } from '@/components/ui/Confirm';

export function FormatStagesEditor({ stages, formatName, skipPhases, skipMilestones, rules, onChange }: {
  stages: FormatStage[];
  formatName: string;
  skipPhases: readonly string[];
  skipMilestones: readonly string[];
  /** The milestone rules in force. */
  rules?: readonly MilestoneRule[];
  onChange: (stages: FormatStage[]) => void;
}) {
  const confirm = useConfirm();
  const offered = stageMilestones(formatName, rules);
  const labelOf = (id: string) => offered.find((m) => m.id === id)?.label ?? `${id} (switched off or removed)`;
  const set = (i: number, patch: Partial<FormatStage>) => onChange(stages.map((s, n) => (n === i ? { ...s, ...patch } : s)));
  const move = (i: number, by: -1 | 1) => {
    const next = [...stages];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };
  const remove = async (i: number) => {
    const name = stages[i].label.trim() || `stage ${i + 1}`;
    if (!(await confirm({ title: `Remove ${name}?`, message: 'It leaves this format’s timeline once you save the format. The milestones themselves stay.', confirmLabel: 'Remove' }))) return;
    onChange(stages.filter((_, n) => n !== i));
  };
  const add = () => {
    const phase = stages[stages.length - 1]?.phase ?? PHASES.find((p) => !skipPhases.includes(p.id))!.id;
    onChange([...stages, { id: '', label: '', phase, milestones: [] }]);
  };

  return (
    <fieldset style={{ border: 'none', margin: 0, padding: 0, width: '100%', display: 'grid', gap: 8 }}>
      <legend style={{ fontSize: 12, color: 'var(--fg-muted)', padding: 0, marginBottom: 4 }}>Stages inside the phases, in order (each is done when its milestones are)</legend>
      {stages.map((s, i) => (
        <div key={i} role="group" aria-label={`Stage ${i + 1}`} style={{ border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 14, padding: '10px 12px', display: 'grid', gap: 8 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <Input size="sm" aria-label={`Stage ${i + 1} name`} placeholder="Stage name" maxLength={30} value={s.label} onChange={(e) => set(i, { label: e.target.value })} />
            <Select size="sm" aria-label={`Stage ${i + 1} phase`} value={s.phase} onChange={(e) => set(i, { phase: e.target.value as Phase })}>
              {PHASES.map((p) => <option key={p.id} value={p.id} disabled={skipPhases.includes(p.id) && p.id !== s.phase}>{p.label}</option>)}
            </Select>
            <Button type="button" variant="ghost" size="sm" aria-label={`Move stage ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>Up</Button>
            <Button type="button" variant="ghost" size="sm" aria-label={`Move stage ${i + 1} down`} disabled={i === stages.length - 1} onClick={() => move(i, 1)}>Down</Button>
            <Button type="button" variant="danger" size="sm" aria-label={`Remove stage ${i + 1}`} onClick={() => void remove(i)}>Remove</Button>
          </div>
          {s.milestones.length > 0 && (
            <ul aria-label={`Stage ${i + 1} milestones`} style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4, fontSize: 13 }}>
              {s.milestones.map((id) => (
                <li key={id} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span>{labelOf(id)}{skipMilestones.includes(id) ? ' (switched off for this format)' : ''}</span>
                  <Button type="button" variant="ghost" size="sm" aria-label={`Take ${labelOf(id)} out of stage ${i + 1}`} onClick={() => set(i, { milestones: s.milestones.filter((m) => m !== id) })}>Take out</Button>
                </li>
              ))}
            </ul>
          )}
          <Select size="sm" aria-label={`Add a milestone to stage ${i + 1}`} value="" onChange={(e) => { if (e.target.value) set(i, { milestones: [...s.milestones, e.target.value] }); }}>
            <option value="">Add a milestone that closes it…</option>
            {offered.filter((m) => !s.milestones.includes(m.id) && !skipMilestones.includes(m.id)).map((m) => (
              <option key={m.id} value={m.id}>{PHASES.find((p) => p.id === m.stage)?.label}: {m.label}</option>
            ))}
          </Select>
        </div>
      ))}
      <div>
        <Button type="button" variant="ghost" size="sm" disabled={stages.length >= MAX_STAGES} onClick={add}>Add a stage</Button>
      </div>
    </fieldset>
  );
}
