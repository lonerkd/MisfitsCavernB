'use client';

// One rule on Admin › Path: what it says now, whether an admin edited it or switched it off, and an editor for the
// fields an admin may change. The saved row holds only what differs from the shipped rule, so a field left alone keeps
// following the shipped one; "Put the shipped rule back" deletes the row.

import React, { useState } from 'react';
import { checkPatch, type RuleKind, type RulePatch } from '@/lib/os/rules/check';
import { describeCondition } from '@/lib/os/rules/describe';
import type { Condition } from '@/lib/os/rules/condition';
import type { RuleEdit } from '@/lib/supabase/admin-path';
import { resetRuleEdit, saveRuleEdit } from '@/lib/supabase/admin-path';
import { ConditionEditor } from './ConditionEditor';
import { Button } from '@/components/ui/Button';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { useToast } from '@/components/ui/Toast';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';

const field: React.CSSProperties = { background: 'rgba(var(--ink-rgb), 0.05)', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8, padding: '6px 10px', color: 'var(--fg-strong)', fontSize: 13 };
const lab: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 12, color: 'var(--fg-muted)' };

/** The values of a rule as shipped, in the shape of a patch. */
export interface Shipped {
  label?: string; hint?: string; crafts?: string[]; done?: Condition; applies?: Condition;
  capability?: string | null;
  title?: string; hours?: number; text?: { do: string; tip: string; why: string; how: string[]; watch?: string };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function PathRuleRow({ kind, id, name, shipped, edit, crafts, capabilities, onChanged }: {
  kind: RuleKind; id: string; name: string; shipped: Shipped; edit: RuleEdit | undefined; crafts: string[]; capabilities: string[]; onChanged: () => void;
}) {
  const { toast } = useToast();
  const key = `${kind}:${id}`;
  const patch = (edit?.patch ?? {}) as Shipped & { text?: Partial<NonNullable<Shipped['text']>> };
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState(() => ({
    label: patch.label ?? shipped.label ?? '', hint: patch.hint ?? shipped.hint ?? '', crafts: patch.crafts ?? shipped.crafts ?? [],
    capability: patch.capability !== undefined ? patch.capability : shipped.capability ?? null,
    title: patch.title ?? shipped.title ?? '', hours: String(patch.hours ?? shipped.hours ?? 1),
    do: patch.text?.do ?? shipped.text?.do ?? '', tip: patch.text?.tip ?? shipped.text?.tip ?? '', why: patch.text?.why ?? shipped.text?.why ?? '',
    how: (patch.text?.how ?? shipped.text?.how ?? []).join('\n'), watch: patch.text?.watch ?? shipped.text?.watch ?? '',
  }));
  const [done, setDone] = useState<Condition | null>((patch.done ?? shipped.done) ?? null);
  const [doneError, setDoneError] = useState<string | null>(null);
  // "Applies when": null means the milestone belongs to every project.
  const [applies, setApplies] = useState<Condition | null>(patch.applies !== undefined ? (patch.applies as Condition | null) : shipped.applies ?? null);
  const [appliesError, setAppliesError] = useState<string | null>(null);
  const off = edit?.off ?? false;
  // A row the app cannot read is ignored by every project; say so instead of showing it as a working edit.
  const unreadable = !!edit && !checkPatch(kind, edit.patch).ok;

  const build = (): Record<string, unknown> => {
    const out: Record<string, unknown> = {};
    if (kind === 'milestone') {
      if (f.label !== shipped.label) out.label = f.label;
      if (f.hint !== shipped.hint) out.hint = f.hint;
      if (!same(f.crafts, shipped.crafts)) out.crafts = f.crafts;
      if (done && !same(done, shipped.done)) out.done = done;
      if (!same(applies, shipped.applies ?? null)) out.applies = applies;
    } else if (kind === 'need') {
      if (f.label !== shipped.label) out.label = f.label;
      if (f.capability !== (shipped.capability ?? null)) out.capability = f.capability;
    } else {
      if (f.title !== shipped.title) out.title = f.title;
      if (Number(f.hours) !== shipped.hours) out.hours = Number(f.hours);
      const t: Record<string, unknown> = {};
      const how = f.how.split('\n').map((l) => l.trim()).filter(Boolean);
      if (f.do !== shipped.text?.do) t.do = f.do;
      if (f.tip !== shipped.text?.tip) t.tip = f.tip;
      if (f.why !== shipped.text?.why) t.why = f.why;
      if (f.watch !== (shipped.text?.watch ?? '')) t.watch = f.watch;
      if (!same(how, shipped.text?.how ?? [])) t.how = how;
      if (Object.keys(t).length) out.text = t;
    }
    return out;
  };

  const save = async () => {
    if (doneError || appliesError) { toast((doneError ?? appliesError)!, 'error'); return; }
    const next = build();
    const checked = checkPatch(kind, next, { crafts: kind === 'milestone' ? crafts : undefined, capabilities: capabilities.length ? capabilities : undefined });
    if (!checked.ok) { toast(checked.error, 'error'); return; }
    setBusy(true);
    const error = Object.keys(next).length === 0 && !off ? await resetRuleEdit(key) : await saveRuleEdit(key, next, off);
    setBusy(false);
    if (error) { toast(`Could not save it: ${error}`, 'error'); return; }
    toast('Saved. Every project reads it from the next page load.', 'success');
    setOpen(false);
    onChanged();
  };
  const toggleOff = async () => {
    setBusy(true);
    const error = await saveRuleEdit(key, (edit?.patch ?? {}) as Record<string, unknown>, !off);
    setBusy(false);
    if (error) { toast(`Could not save it: ${error}`, 'error'); return; }
    toast(off ? 'Switched on' : 'Switched off', 'success');
    onChanged();
  };
  const reset = async () => {
    setBusy(true);
    const error = await resetRuleEdit(key);
    setBusy(false);
    if (error) { toast(`Could not put it back: ${error}`, 'error'); return; }
    toast('The shipped rule is back', 'success');
    setOpen(false);
    onChanged();
  };
  const toggleCraft = (c: string) => setF({ ...f, crafts: f.crafts.includes(c) ? f.crafts.filter((x) => x !== c) : [...f.crafts, c] });

  return (
    <li style={{ border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 14, padding: '10px 12px', opacity: off ? 0.65 : 1 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <strong style={{ fontSize: 14 }}>{name}</strong>
          {edit && !off && !unreadable && <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--accent)' }}>Edited</span>}
          {unreadable && <span role="alert" style={{ marginLeft: 8, fontSize: 11, color: 'var(--danger)' }}>This edit cannot be read, so projects ignore it. Put the shipped rule back, or save it again.</span>}
          {off && <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--fg-muted)' }}>Switched off</span>}
          {(kind === 'milestone' && (patch.done ?? shipped.done)) ? <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>Done when {describeCondition((patch.done ?? shipped.done)!)}</div> : null}
          {(kind === 'milestone' && (patch.applies !== undefined ? patch.applies : shipped.applies)) ? <div style={{ fontSize: 12, color: 'var(--fg-muted)' }}>Applies when {describeCondition((patch.applies !== undefined ? patch.applies : shipped.applies) as Condition)}</div> : null}
          {edit && <div style={{ fontSize: 11, color: 'var(--fg-dim)' }}>Last changed {new Date(edit.updated_at).toLocaleString()}</div>}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <Button type="button" variant="ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>{open ? 'Close' : 'Edit'}</Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => void toggleOff()}>{off ? 'Switch on' : 'Switch off'}</Button>
        </div>
      </div>
      {open && (
        <form onSubmit={(e) => { e.preventDefault(); void save(); }} aria-label={`Edit ${name}`} style={{ display: 'grid', gap: 10, marginTop: 12 }}>
          {kind !== 'step' && <label style={lab}>Label<Input value={f.label} maxLength={kind === 'need' ? 60 : 120} onChange={(e) => setF({ ...f, label: e.target.value })} size="sm" /></label>}
          {kind === 'milestone' && <label style={lab}>Hint<Input value={f.hint} maxLength={300} onChange={(e) => setF({ ...f, hint: e.target.value })} size="sm" /></label>}
          {kind === 'milestone' && (
            <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
              <legend style={{ fontSize: 12, color: 'var(--fg-muted)', marginBottom: 4 }}>Who usually does it</legend>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
                {crafts.map((c) => <DiscSwitch key={c} compact hideState label={c} text={c} on={f.crafts.includes(c)} onChange={() => toggleCraft(c)} />)}
              </div>
            </fieldset>
          )}
          {kind === 'milestone' && done && <ConditionEditor value={done} onChange={(c, e) => { if (c) setDone(c); setDoneError(e); }} />}
          {kind === 'milestone' && (
            <fieldset style={{ border: 'none', padding: 0, margin: 0, display: 'grid', gap: 6 }}>
              <legend style={{ fontSize: 12, color: 'var(--fg-muted)', marginBottom: 4 }}>Applies when</legend>
              <span style={{ fontSize: 12, display: 'flex' }}>
                <DiscSwitch compact hideState label="Only for projects whose brief says so" text="Only for projects whose brief says so (the rest read it as “not for this project”)"
                  on={applies !== null} onChange={(next) => { setAppliesError(null); setApplies(next ? { op: 'chose', key: 'goal', values: ['festivals'] } : null); }} />
              </span>
              {applies && <ConditionEditor value={applies} onChange={(c, e) => { if (c) setApplies(c); setAppliesError(e); }} />}
            </fieldset>
          )}
          {kind === 'need' && (
            <label style={lab}>Who can act on it (anyone who can shape the project, if none is picked)
              <Select value={f.capability ?? ''} onChange={(e) => setF({ ...f, capability: e.target.value === '' ? null : e.target.value })} size="sm">
                <option value="">Anyone who can shape the project</option>
                {[...new Set([...(f.capability ? [f.capability] : []), ...capabilities])].map((c) => <option key={c} value={c}>{c}</option>)}
              </Select>
            </label>
          )}
          {kind === 'step' && (
            <>
              <label style={lab}>Title<Input value={f.title} maxLength={120} onChange={(e) => setF({ ...f, title: e.target.value })} size="sm" /></label>
              <label style={lab}>Hours (at a first-timer’s pace the Guide scales it)<input type="number" min={0.5} step={0.5} value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} style={{ ...field, width: 110 }} /></label>
              <label style={lab}>What to do<Textarea rows={2} value={f.do} maxLength={600} onChange={(e) => setF({ ...f, do: e.target.value })}  /></label>
              <label style={lab}>Tip<Textarea rows={2} value={f.tip} maxLength={600} onChange={(e) => setF({ ...f, tip: e.target.value })}  /></label>
              <label style={lab}>Why<Textarea rows={3} value={f.why} maxLength={600} onChange={(e) => setF({ ...f, why: e.target.value })}  /></label>
              <label style={lab}>How, one line per step<Textarea rows={4} value={f.how} onChange={(e) => setF({ ...f, how: e.target.value })}  /></label>
              <label style={lab}>Watch for<Textarea rows={2} value={f.watch} maxLength={600} onChange={(e) => setF({ ...f, watch: e.target.value })}  /></label>
            </>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button>
            {edit && <Button type="button" variant="ghost" disabled={busy} onClick={() => void reset()}>Put the shipped rule back</Button>}
          </div>
        </form>
      )}
    </li>
  );
}

export type { RulePatch };
