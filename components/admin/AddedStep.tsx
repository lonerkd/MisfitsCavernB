'use client';

// A whole new Guide step on Admin › Path (Project OS slice 2, BACKLOG 3.63): an admin adds a step the shipped guides do not
// have, with its phase, its title, the hours, the checklist line and the longer words, where the work is done, the guides it
// is in and who it is for. It ticks itself when the milestone it follows is done (a shipped one or one an admin added), or is
// ticked by hand. It is saved as a `step:added-…` row in public.path_rules; every guide reads it on its next page load,
// after the steps of its phase.

import React, { useState } from 'react';
import { addedStep, STEP_DEPTS, type AddedStep } from '@/lib/os/rules/check';
import type { Place } from '@/lib/os/progress';
import { PHASES, type Phase } from '@/lib/os/phases';
import type { Dept } from '@/lib/guides/steps';
import type { RuleEdit } from '@/lib/supabase/admin-path';
import { resetRuleEdit, saveRuleEdit } from '@/lib/supabase/admin-path';
import { PLACE_CHOICES, keyOf } from './AddedMilestone';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { useConfirm } from '@/components/ui/Confirm';
import { useToast } from '@/components/ui/Toast';

const DEPT_NAMES: Record<Dept, string> = {
  direction: 'Direction', production: 'Production', writing: 'Writing', camera: 'Camera', sound: 'Sound', art: 'Art',
  performer: 'Performers', post: 'Post', other: 'Everyone else',
};

/** What the form offers to choose from: the milestones a step can follow and the guides it can be in. */
export interface StepChoices {
  milestones: { id: string; label: string }[];
  workflows: { id: string; label: string }[];
}

export function AddedStepForm({ phase, initial, choices, onSave, onCancel, busy }: {
  phase: Phase; initial?: AddedStep; choices: StepChoices; busy: boolean;
  onSave: (patch: Record<string, unknown>) => void; onCancel: () => void;
}) {
  const { toast } = useToast();
  const [f, setF] = useState({
    phase: initial?.phase ?? phase, title: initial?.title ?? '', hours: String(initial?.hours ?? 2),
    do: initial?.text.do ?? '', tip: initial?.text.tip ?? '', why: initial?.text.why ?? '',
    milestone: initial?.milestone ?? '',
  });
  const [workflows, setWorkflows] = useState<string[] | null>(initial?.workflows ?? null);
  const [depts, setDepts] = useState<Dept[] | null>(initial?.depts ?? null);
  const startPlace = initial?.place ?? { kind: 'hub', anchor: 'production' };
  const listed = PLACE_CHOICES.some((c) => keyOf(c.place) === keyOf(startPlace));
  const [placeKey, setPlaceKey] = useState(listed ? keyOf(startPlace) : 'path');
  const [path, setPath] = useState(startPlace.kind === 'path' ? startPlace.path : '/');

  const submit = () => {
    const place: Place = placeKey === 'path' ? { kind: 'path', path: path.trim() } : JSON.parse(placeKey) as Place;
    const text: Record<string, unknown> = { do: f.do.trim(), ...(f.tip.trim() ? { tip: f.tip.trim() } : {}), ...(f.why.trim() ? { why: f.why.trim() } : {}), ...(initial?.text.how.length ? { how: initial.text.how } : {}) };
    const patch: Record<string, unknown> = {
      phase: f.phase, title: f.title.trim(), hours: Number(f.hours), place, text,
      ...(f.milestone ? { milestone: f.milestone } : {}), ...(workflows ? { workflows } : {}), ...(depts ? { depts } : {}),
    };
    const checked = addedStep(initial?.id ?? 'added-check', patch);
    if (!checked.ok) { toast(checked.error, 'error'); return; }
    onSave(patch);
  };
  const flip = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} aria-label={initial ? `Edit ${initial.title}` : 'Add a step'} style={{ display: 'grid', gap: 10, marginTop: 12 }}>
      <Input size="sm" label="Title" value={f.title} maxLength={120} onChange={(e) => setF({ ...f, title: e.target.value })} />
      <Input size="sm" label="The checklist line" value={f.do} maxLength={600} onChange={(e) => setF({ ...f, do: e.target.value })} />
      <Input size="sm" label="A tip (optional)" value={f.tip} maxLength={600} onChange={(e) => setF({ ...f, tip: e.target.value })} />
      <Input size="sm" label="Why it matters (optional)" value={f.why} maxLength={600} onChange={(e) => setF({ ...f, why: e.target.value })} />
      <Input size="sm" type="number" min={0.5} max={200} step={0.5} label="About how many hours" value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} />
      <Select size="sm" label="Phase" value={f.phase} onChange={(e) => setF({ ...f, phase: e.target.value as Phase })}>
        {PHASES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
      </Select>
      <Select size="sm" label="Where the work is done" value={placeKey} onChange={(e) => setPlaceKey(e.target.value)}>
        {PLACE_CHOICES.map((c) => <option key={c.label} value={keyOf(c.place)}>{c.label}</option>)}
        <option value="path">Another page of the suite…</option>
      </Select>
      {placeKey === 'path' && <Input size="sm" label="The page, starting with a slash" value={path} maxLength={120} onChange={(e) => setPath(e.target.value)} />}
      <Select size="sm" label="Ticks itself when" value={f.milestone} onChange={(e) => setF({ ...f, milestone: e.target.value })}>
        <option value="">Never: it is ticked by hand</option>
        {choices.milestones.map((m) => <option key={m.id} value={m.id}>{m.label} is done</option>)}
      </Select>
      <fieldset style={{ border: 'none', padding: 0, margin: 0, display: 'grid', gap: 6 }}>
        <legend style={{ fontSize: 12, color: 'var(--fg-muted)', marginBottom: 4 }}>In which guides</legend>
        <span style={{ fontSize: 12, display: 'flex' }}>
          <DiscSwitch compact hideState label="In every guide" text="In every guide" on={workflows === null} onChange={(all) => setWorkflows(all ? null : [])} />
        </span>
        {workflows !== null && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
            {choices.workflows.map((w) => <DiscSwitch key={w.id} compact hideState label={w.label} text={w.label} on={workflows.includes(w.id)} onChange={() => setWorkflows(flip(workflows, w.id))} />)}
          </div>
        )}
      </fieldset>
      <fieldset style={{ border: 'none', padding: 0, margin: 0, display: 'grid', gap: 6 }}>
        <legend style={{ fontSize: 12, color: 'var(--fg-muted)', marginBottom: 4 }}>Who it is for</legend>
        <span style={{ fontSize: 12, display: 'flex' }}>
          <DiscSwitch compact hideState label="Everyone on the project" text="Everyone on the project" on={depts === null} onChange={(all) => setDepts(all ? null : [])} />
        </span>
        {depts !== null && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
            {STEP_DEPTS.map((d) => <DiscSwitch key={d} compact hideState label={DEPT_NAMES[d]} text={DEPT_NAMES[d]} on={depts.includes(d)} onChange={() => setDepts(flip(depts, d))} />)}
          </div>
        )}
      </fieldset>
      <div style={{ display: 'flex', gap: 8 }}>
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save' : 'Add it'}</Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

/** One added step on Admin › Path: what it says, and Edit, Switch off and Delete. */
export function AddedStepRow({ step, edit, choices, onChanged }: { step: AddedStep; edit: RuleEdit; choices: StepChoices; onChanged: () => void }) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const key = `step:${step.id}`;
  const follows = step.milestone ? choices.milestones.find((m) => m.id === step.milestone)?.label ?? step.milestone : null;
  const inGuides = step.workflows ? step.workflows.map((w) => choices.workflows.find((x) => x.id === w)?.label ?? w).join(', ') : 'every guide';
  const run = async (work: () => Promise<string | null>, ok: string) => {
    setBusy(true);
    const error = await work();
    setBusy(false);
    if (error) { toast(`Could not save it: ${error}`, 'error'); return false; }
    toast(ok, 'success');
    onChanged();
    return true;
  };
  const remove = async () => {
    if (!(await confirm({ title: 'Delete this step?', message: `“${step.title}” leaves every guide on its next page load, with anyone’s tick on it. Switching it off keeps it here to switch on again.`, confirmLabel: 'Delete' }))) return;
    await run(() => resetRuleEdit(key), 'Deleted');
  };
  return (
    <li style={{ border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 14, padding: '10px 12px', opacity: edit.off ? 0.65 : 1 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <strong style={{ fontSize: 14 }}>{step.title}</strong>
          <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--accent)' }}>Added</span>
          {edit.off && <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--fg-muted)' }}>Switched off</span>}
          <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{step.text.do}</div>
          <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{follows ? `Ticks itself when ${follows} is done` : 'Ticked by hand'} · about {step.hours} h · in {inGuides}{step.depts ? ` · for ${step.depts.map((d) => DEPT_NAMES[d]).join(', ')}` : ''}</div>
          <div style={{ fontSize: 11, color: 'var(--fg-dim)' }}>Last changed {new Date(edit.updated_at).toLocaleString()}</div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <Button type="button" variant="ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? 'Close' : 'Edit'}</Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => void run(() => saveRuleEdit(key, edit.patch, !edit.off), edit.off ? 'Switched on' : 'Switched off')}>{edit.off ? 'Switch on' : 'Switch off'}</Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => void remove()}>Delete</Button>
        </div>
      </div>
      {open && (
        <AddedStepForm phase={step.phase} initial={step} choices={choices} busy={busy} onCancel={() => setOpen(false)}
          onSave={(patch) => void run(() => saveRuleEdit(key, patch, edit.off), 'Saved. Every guide reads it from the next page load.').then((ok) => { if (ok) setOpen(false); })} />
      )}
    </li>
  );
}
