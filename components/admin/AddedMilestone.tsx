'use client';

// A whole new milestone on Admin › Path (Project OS slice 2, BACKLOG 3.63): an admin adds a step the shipped list does not
// have, with its stage, its words, where the work is done, when it counts as done and who usually does it. It is saved as a
// `milestone:added-…` row in public.path_rules and every project reads it on its next page load, after the shipped
// milestones of its stage. What it can read is the project's facts, the same as a shipped milestone.

import React, { useState } from 'react';
import { addedMilestone, HUB_ANCHORS, STUDIO_TABS } from '@/lib/os/rules/check';
import { SECTIONS_BY_TAB } from '@/lib/os/studio-tabs';
import { describeCondition } from '@/lib/os/rules/describe';
import type { Condition } from '@/lib/os/rules/condition';
import type { MilestoneRule } from '@/lib/os/rules/milestones';
import { PRODUCTION_VIEWS, type Place } from '@/lib/os/progress';
import { PHASES, type Phase } from '@/lib/os/phases';
import type { RuleEdit } from '@/lib/supabase/admin-path';
import { resetRuleEdit, saveRuleEdit } from '@/lib/supabase/admin-path';
import { ConditionEditor } from './ConditionEditor';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { useConfirm } from '@/components/ui/Confirm';
import { useToast } from '@/components/ui/Toast';

const HUB_NAMES: Record<(typeof HUB_ANCHORS)[number], string> = { logline: 'the logline', production: 'production', brief: 'About this project', guide: 'the Guide' };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Every place a picker offers, as a label and the place itself; "another page" is typed. */
export const PLACE_CHOICES: { label: string; place: Place }[] = [
  { label: 'Project page', place: { kind: 'hub' } },
  ...HUB_ANCHORS.map((a) => ({ label: `Project page › ${cap(HUB_NAMES[a])}`, place: { kind: 'hub', anchor: a } as Place })),
  ...STUDIO_TABS.map((t) => ({ label: `Studio › ${cap(t)}`, place: { kind: 'studio', tab: t } as Place })),
  ...PRODUCTION_VIEWS.map((v) => ({ label: `Studio › Production › ${cap(v)}`, place: { kind: 'studio', tab: 'production', view: v } as Place })),
  ...STUDIO_TABS.flatMap((t) => (SECTIONS_BY_TAB[t] ?? []).map((s) => ({ label: `Studio › ${cap(t)} › ${cap(s)}`, place: { kind: 'studio', tab: t, section: s } as Place }))),
];
export const keyOf = (p: Place) => JSON.stringify(p);

/** A slug from the label, for the row's key: `added-` and the first few words. */
export function addedId(label: string, taken: readonly string[]): string {
  const base = `added-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'step'}`;
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}

export function AddedMilestoneForm({ stage, initial, crafts, onSave, onCancel, busy }: {
  stage: Phase; initial?: MilestoneRule; crafts: string[]; busy: boolean;
  onSave: (patch: Record<string, unknown>) => void; onCancel: () => void;
}) {
  const { toast } = useToast();
  const [f, setF] = useState({
    stage: initial?.stage ?? stage, label: initial?.label ?? '', hint: initial?.hint ?? '',
    crafts: initial?.crafts ?? ['Producer'],
  });
  const startPlace = initial?.place ?? { kind: 'hub', anchor: 'production' };
  const listed = PLACE_CHOICES.some((c) => keyOf(c.place) === keyOf(startPlace));
  const [placeKey, setPlaceKey] = useState(listed ? keyOf(startPlace) : 'path');
  const [path, setPath] = useState(startPlace.kind === 'path' ? startPlace.path : '/');
  const [done, setDone] = useState<Condition>(initial?.done ?? { op: 'gt', fact: 'scenes', value: 0 });
  const [doneError, setDoneError] = useState<string | null>(null);
  const [applies, setApplies] = useState<Condition | null>(initial?.applies ?? null);
  const [appliesError, setAppliesError] = useState<string | null>(null);

  const submit = () => {
    if (doneError || appliesError) { toast((doneError ?? appliesError)!, 'error'); return; }
    const place: Place = placeKey === 'path' ? { kind: 'path', path: path.trim() } : JSON.parse(placeKey) as Place;
    const patch: Record<string, unknown> = { stage: f.stage, label: f.label.trim(), hint: f.hint, place, done, crafts: f.crafts, ...(applies ? { applies } : {}) };
    const checked = addedMilestone(initial?.id ?? 'added-check', patch, { crafts });
    if (!checked.ok) { toast(checked.error, 'error'); return; }
    onSave(patch);
  };
  const toggleCraft = (c: string) => setF({ ...f, crafts: f.crafts.includes(c) ? f.crafts.filter((x) => x !== c) : [...f.crafts, c] });

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} aria-label={initial ? `Edit ${initial.label}` : 'Add a milestone'} style={{ display: 'grid', gap: 10, marginTop: 12 }}>
      <Input size="sm" label="Label" value={f.label} maxLength={120} onChange={(e) => setF({ ...f, label: e.target.value })} />
      <Input size="sm" label="Hint" value={f.hint} maxLength={300} onChange={(e) => setF({ ...f, hint: e.target.value })} />
      <Select size="sm" label="Stage" value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value as Phase })}>
        {PHASES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
      </Select>
      <Select size="sm" label="Where the work is done" value={placeKey} onChange={(e) => setPlaceKey(e.target.value)}>
        {PLACE_CHOICES.map((c) => <option key={c.label} value={keyOf(c.place)}>{c.label}</option>)}
        <option value="path">Another page of the suite…</option>
      </Select>
      {placeKey === 'path' && <Input size="sm" label="The page, starting with a slash" value={path} maxLength={120} onChange={(e) => setPath(e.target.value)} />}
      <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
        <legend style={{ fontSize: 12, color: 'var(--fg-muted)', marginBottom: 4 }}>Who usually does it</legend>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
          {crafts.map((c) => <DiscSwitch key={c} compact hideState label={c} text={c} on={f.crafts.includes(c)} onChange={() => toggleCraft(c)} />)}
        </div>
      </fieldset>
      <ConditionEditor value={done} onChange={(c, e) => { if (c) setDone(c); setDoneError(e); }} />
      <fieldset style={{ border: 'none', padding: 0, margin: 0, display: 'grid', gap: 6 }}>
        <legend style={{ fontSize: 12, color: 'var(--fg-muted)', marginBottom: 4 }}>Applies when</legend>
        <span style={{ fontSize: 12, display: 'flex' }}>
          <DiscSwitch compact hideState label="Only for projects whose brief says so" text="Only for projects whose brief says so (the rest read it as “not for this project”)"
            on={applies !== null} onChange={(next) => { setAppliesError(null); setApplies(next ? { op: 'chose', key: 'goal', values: ['festivals'] } : null); }} />
        </span>
        {applies && <ConditionEditor value={applies} onChange={(c, e) => { if (c) setApplies(c); setAppliesError(e); }} />}
      </fieldset>
      <div style={{ display: 'flex', gap: 8 }}>
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save' : 'Add it'}</Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

/** One added milestone on Admin › Path: what it says, and Edit, Switch off and Delete. */
export function AddedMilestoneRow({ rule, edit, crafts, onChanged }: { rule: MilestoneRule; edit: RuleEdit; crafts: string[]; onChanged: () => void }) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const key = `milestone:${rule.id}`;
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
    if (!(await confirm({ title: 'Delete this milestone?', message: `“${rule.label}” leaves every project’s path on its next page load. Switching it off keeps it here to switch on again.`, confirmLabel: 'Delete' }))) return;
    await run(() => resetRuleEdit(key), 'Deleted');
  };
  return (
    <li style={{ border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 14, padding: '10px 12px', opacity: edit.off ? 0.65 : 1 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <strong style={{ fontSize: 14 }}>{rule.label}</strong>
          <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--accent)' }}>Added</span>
          {edit.off && <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--fg-muted)' }}>Switched off</span>}
          <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>Done when {describeCondition(rule.done)}</div>
          {rule.applies && <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>Applies when {describeCondition(rule.applies)}</div>}
          <div style={{ fontSize: 11, color: 'var(--fg-dim)' }}>Last changed {new Date(edit.updated_at).toLocaleString()}</div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <Button type="button" variant="ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? 'Close' : 'Edit'}</Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => void run(() => saveRuleEdit(key, edit.patch, !edit.off), edit.off ? 'Switched on' : 'Switched off')}>{edit.off ? 'Switch on' : 'Switch off'}</Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => void remove()}>Delete</Button>
        </div>
      </div>
      {open && (
        <AddedMilestoneForm stage={rule.stage} initial={rule} crafts={crafts} busy={busy} onCancel={() => setOpen(false)}
          onSave={(patch) => void run(() => saveRuleEdit(key, patch, edit.off), 'Saved. Every project reads it from the next page load.').then((ok) => { if (ok) setOpen(false); })} />
      )}
    </li>
  );
}
