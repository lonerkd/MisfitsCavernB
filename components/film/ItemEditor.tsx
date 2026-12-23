'use client';

// Edit one open-kind item (an episode, a guest, a level…): its name, the fields its kind declares, and any fields of its own.
// Saves to `project_items`; says plainly when a save fails; asks before it removes. The rules are `lib/os/kinds.ts`.

import React, { useState } from 'react';
import { saveItem, removeItem, type ProjectItem } from '@/lib/film/items';
import { cleanFields, fieldKeyOf, fieldLabel, type FieldValue, type KindDef } from '@/lib/os/kinds';
import { useToast } from '@/components/ui/Toast';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { useConfirm } from '@/components/ui/Confirm';
import { undoableDelete } from '@/lib/os/undo-rows';

const input: React.CSSProperties = { background: 'rgba(var(--ink-rgb), 0.05)', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 8, padding: 8, color: 'var(--fg-strong)', font: 'inherit', width: '100%', boxSizing: 'border-box' };
const labelStyle: React.CSSProperties = { display: 'grid', gap: 4, fontSize: 12, color: 'var(--fg-muted)' };
const button: React.CSSProperties = { background: 'none', border: '1px solid var(--border-2)', borderRadius: 8, padding: '8px 12px', color: 'var(--fg-strong)', cursor: 'pointer', fontSize: 14 };

export function ItemEditor({ item, def, onDone, onRemoved }: { item: ProjectItem; def: KindDef; onDone: () => void; onRemoved: () => void }) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [label, setLabel] = useState(item.label);
  const [values, setValues] = useState<Record<string, FieldValue | undefined>>({ ...item.fields });
  const [newKey, setNewKey] = useState('');
  const [saving, setSaving] = useState(false);
  const declared = new Set(def.fields.map((f) => f.key));
  const freeKeys = Object.keys(values).filter((k) => !declared.has(k));
  const set = (key: string, v: FieldValue | undefined) => setValues((cur) => ({ ...cur, [key]: v }));

  const save = async () => {
    if (!label.trim()) { toast('Give it a name first.', 'error'); return; }
    const cleaned = cleanFields(def, values);
    if ('error' in cleaned) { toast(cleaned.error, 'error'); return; }
    setSaving(true);
    const error = await saveItem(item.id, { label, fields: cleaned.fields });
    setSaving(false);
    if (error) { toast(`Could not save it: ${error}`, 'error'); return; }
    toast('Saved.', 'success');
    onDone();
  };
  const remove = async () => {
    if (!await confirm({ message: `Remove “${item.label}”? Everything attached to it loses the link. Ctrl/⌘ Z brings it back, links and all.`, confirmLabel: 'Remove' })) return;
    try {
      // The item and its links in the film graph go together and come back together.
      await undoableDelete({ label: `Removed “${item.label}”`, sources: [
          { table: 'project_items', column: 'id', value: item.id },
          { table: 'links', column: 'from_entity', value: item.id, orderBy: 'to_entity' },
          { table: 'links', column: 'to_entity', value: item.id, orderBy: 'from_entity' },
        ], remove: async () => { const error = await removeItem(item.id); if (error) throw new Error(error); } });
    } catch (e) { toast(`Could not remove it: ${e instanceof Error ? e.message : 'try again'}`, 'error'); return; }
    onRemoved();
  };
  const addKey = () => {
    const key = fieldKeyOf(newKey);
    if (!key) { toast('A field needs a name made of letters or numbers.', 'error'); return; }
    if (key in values) { toast('It already has that field.', 'error'); return; }
    set(key, '');
    setNewKey('');
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(); }} style={{ display: 'grid', gap: 10, marginTop: 8 }} aria-label={`Edit ${item.label}`}>
      <label style={labelStyle}>Name
        <input value={label} maxLength={200} onChange={(e) => setLabel(e.target.value)} style={input} />
      </label>
      {def.fields.map((f) => {
        const v = values[f.key];
        if (f.type === 'check') {
          return <span key={f.key} style={{ ...labelStyle, display: 'flex', alignItems: 'center' }}><DiscSwitch compact hideState label={f.label} text={f.label} on={v === true} onChange={(next) => set(f.key, next)} /></span>;
        }
        return (
          <label key={f.key} style={labelStyle}>{f.label}
            {f.type === 'longtext' ? <textarea rows={3} value={String(v ?? '')} onChange={(e) => set(f.key, e.target.value)} style={input} />
              : f.type === 'select' ? (
                <select value={String(v ?? '')} onChange={(e) => set(f.key, e.target.value || undefined)} style={input}>
                  <option value="">—</option>
                  {f.options?.map((o) => <option key={o} value={o}>{o}</option>)}
                </select>
              ) : <input type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'} step="any" value={String(v ?? '')} onChange={(e) => set(f.key, e.target.value)} style={input} />}
          </label>
        );
      })}
      {freeKeys.map((k) => (
        <label key={k} style={labelStyle}>{fieldLabel(def, k)}
          <span style={{ display: 'flex', gap: 6 }}>
            <input value={String(values[k] ?? '')} onChange={(e) => set(k, e.target.value)} style={input} />
            <button type="button" aria-label={`Remove the ${fieldLabel(def, k)} field`} onClick={() => set(k, undefined)} style={{ ...button, padding: '0 10px' }}>×</button>
          </span>
        </label>
      ))}
      <div style={{ display: 'flex', gap: 6 }}>
        <input aria-label="A field of your own" placeholder="Add a field of your own" value={newKey} onChange={(e) => setNewKey(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addKey(); } }} style={input} />
        <button type="button" onClick={addKey} style={button}>Add</button>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="submit" disabled={saving} style={{ ...button, background: 'var(--fg-strong)', color: 'var(--bg-2)' }}>{saving ? 'Saving…' : 'Save'}</button>
        <button type="button" onClick={onDone} style={button}>Cancel</button>
        <button type="button" onClick={() => void remove()} style={{ ...button, marginLeft: 'auto', color: 'var(--danger)' }}>Remove</button>
      </div>
    </form>
  );
}
