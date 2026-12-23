'use client';

// A whole new need on Admin › Path (Project OS slice 2, BACKLOG 3.63): something the brain should say is missing that the
// shipped readers do not look for. It is saved as a `need:added-…` row in public.path_rules; every project shows it while its
// "done when" is not met, to whoever can act on it. What it can read is the project's facts, the same as a milestone.

import React, { useState } from 'react';
import { addedNeed, NEED_AREAS, type AddedNeed, type NeedArea } from '@/lib/os/rules/check';
import { describeCondition } from '@/lib/os/rules/describe';
import type { Condition } from '@/lib/os/rules/condition';
import type { Place } from '@/lib/os/progress';
import { resetRuleEdit, saveRuleEdit, type RuleEdit } from '@/lib/supabase/admin-path';
import { PLACE_CHOICES, keyOf } from './AddedMilestone';
import { ConditionEditor } from './ConditionEditor';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { useConfirm } from '@/components/ui/Confirm';
import { useToast } from '@/components/ui/Toast';

const AREA_NAMES: Record<NeedArea, string> = { scenes: 'Scenes', casting: 'Casting', paperwork: 'Paperwork', budget: 'Budget', brief: 'Brief', staffing: 'Staffing' };

export function AddedNeedForm({ initial, capabilities, onSave, onCancel, busy }: {
  initial?: AddedNeed; capabilities: string[]; busy: boolean;
  onSave: (patch: Record<string, unknown>) => void; onCancel: () => void;
}) {
  const { toast } = useToast();
  const [f, setF] = useState({ area: initial?.area ?? 'paperwork' as NeedArea, label: initial?.label ?? '', detail: initial?.detail ?? '', capability: initial?.capability ?? '' });
  const startPlace: Place = initial?.place ?? { kind: 'studio', tab: 'production', view: 'paperwork' };
  const listed = PLACE_CHOICES.some((c) => keyOf(c.place) === keyOf(startPlace));
  const [placeKey, setPlaceKey] = useState(listed ? keyOf(startPlace) : 'path');
  const [path, setPath] = useState(startPlace.kind === 'path' ? startPlace.path : '/');
  const [done, setDone] = useState<Condition>(initial?.done ?? { op: 'gt', fact: 'documents', value: 0 });
  const [doneError, setDoneError] = useState<string | null>(null);
  const [applies, setApplies] = useState<Condition | null>(initial?.applies ?? null);
  const [appliesError, setAppliesError] = useState<string | null>(null);

  const submit = () => {
    if (doneError || appliesError) { toast((doneError ?? appliesError)!, 'error'); return; }
    const place: Place = placeKey === 'path' ? { kind: 'path', path: path.trim() } : JSON.parse(placeKey) as Place;
    const patch: Record<string, unknown> = { area: f.area, label: f.label.trim(), detail: f.detail.trim(), place, done, capability: f.capability || null, ...(applies ? { applies } : {}) };
    const checked = addedNeed(initial?.id ?? 'added-check', patch, capabilities.length ? { capabilities } : {});
    if (!checked.ok) { toast(checked.error, 'error'); return; }
    onSave(patch);
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} aria-label={initial ? `Edit ${initial.label}` : 'Add a need'} style={{ display: 'grid', gap: 10, marginTop: 12 }}>
      <Input size="sm" label="Label" value={f.label} maxLength={60} onChange={(e) => setF({ ...f, label: e.target.value })} />
      <Input size="sm" label="What is missing" value={f.detail} maxLength={200} onChange={(e) => setF({ ...f, detail: e.target.value })} />
      <Select size="sm" label="Area" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value as NeedArea })}>
        {NEED_AREAS.map((a) => <option key={a} value={a}>{AREA_NAMES[a]}</option>)}
      </Select>
      <Select size="sm" label="Where it is fixed" value={placeKey} onChange={(e) => setPlaceKey(e.target.value)}>
        {PLACE_CHOICES.map((c) => <option key={c.label} value={keyOf(c.place)}>{c.label}</option>)}
        <option value="path">Another page of the suite…</option>
      </Select>
      {placeKey === 'path' && <Input size="sm" label="The page, starting with a slash" value={path} maxLength={120} onChange={(e) => setPath(e.target.value)} />}
      <Select size="sm" label="Who can act on it" value={f.capability} onChange={(e) => setF({ ...f, capability: e.target.value })}>
        <option value="">Anyone who can shape the project</option>
        {[...new Set([...capabilities, ...(f.capability ? [f.capability] : [])])].map((c) => <option key={c} value={c}>{c}</option>)}
      </Select>
      <ConditionEditor value={done} onChange={(c, e) => { if (c) setDone(c); setDoneError(e); }} />
      <fieldset style={{ border: 'none', padding: 0, margin: 0, display: 'grid', gap: 6 }}>
        <legend style={{ fontSize: 12, color: 'var(--fg-muted)', marginBottom: 4 }}>Applies when</legend>
        <span style={{ fontSize: 12, display: 'flex' }}>
          <DiscSwitch compact hideState label="Only for some projects" text="Only for some projects (the rest never see it)"
            on={applies !== null} onChange={(next) => { setAppliesError(null); setApplies(next ? { op: 'gt', fact: 'scenes', value: 0 } : null); }} />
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

/** One added need on Admin › Path: what it says, its on switch, Edit and Delete. */
export function AddedNeedRow({ need, edit, capabilities, onChanged }: { need: AddedNeed; edit: RuleEdit; capabilities: string[]; onChanged: () => void }) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const key = `need:${need.id}`;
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
    if (!(await confirm({ title: 'Delete this need?', message: `“${need.label}” leaves every project on its next page load. Switching it off keeps it here to switch on again.`, confirmLabel: 'Delete' }))) return;
    await run(() => resetRuleEdit(key), 'Deleted');
  };
  return (
    <li style={{ border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 14, padding: '10px 12px', opacity: edit.off ? 0.65 : 1 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <strong style={{ fontSize: 14 }}>{need.label}</strong>
          <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--accent)' }}>Added</span>
          <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{AREA_NAMES[need.area]}: {need.detail}</div>
          <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>Done when {describeCondition(need.done)}</div>
          {need.applies && <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>Applies when {describeCondition(need.applies)}</div>}
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <DiscSwitch compact label={`${need.label} on`} on={!edit.off} disabled={busy} onChange={(on) => void run(() => saveRuleEdit(key, edit.patch, !on), on ? 'Switched on' : 'Switched off')} />
          <Button type="button" variant="ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? 'Close' : 'Edit'}</Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => void remove()}>Delete</Button>
        </div>
      </div>
      {open && (
        <AddedNeedForm initial={need} capabilities={capabilities} busy={busy} onCancel={() => setOpen(false)}
          onSave={(patch) => void run(() => saveRuleEdit(key, patch, edit.off), 'Saved. Every project reads it from the next page load.').then((ok) => { if (ok) setOpen(false); })} />
      )}
    </li>
  );
}
