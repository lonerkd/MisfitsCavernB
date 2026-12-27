'use client';

// Edit one open-kind item (an episode, a guest, a level…): its name, the fields its kind declares, and any fields of its own.
// Saves to `project_items`; says plainly when a save fails; asks before it removes. The rules are `lib/os/kinds.ts`.

import React, { useState } from 'react';
import { saveItem, removeItem, type ProjectItem } from '@/lib/film/items';
import { cleanFields, fieldKeyOf, fieldLabel, type FieldValue, type KindDef } from '@/lib/os/kinds';
import { useToast } from '@/components/ui/Toast';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { useConfirm } from '@/components/ui/Confirm';
import { undoableDelete } from '@/lib/os/undo-rows';

const labelStyle: React.CSSProperties = { display: 'grid', gap: 4, fontSize: 12, color: 'var(--fg-muted)' };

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
        <Input size="sm" value={label} maxLength={200} onChange={(e) => setLabel(e.target.value)} />
      </label>
      {def.fields.map((f) => {
        const v = values[f.key];
        if (f.type === 'check') {
          return <span key={f.key} style={{ ...labelStyle, display: 'flex', alignItems: 'center' }}><DiscSwitch compact hideState label={f.label} text={f.label} on={v === true} onChange={(next) => set(f.key, next)} /></span>;
        }
        return (
          <label key={f.key} style={labelStyle}>{f.label}
            {f.type === 'longtext' ? <Textarea rows={3} value={String(v ?? '')} onChange={(e) => set(f.key, e.target.value)} />
              : f.type === 'select' ? (
                <Select size="sm" value={String(v ?? '')} onChange={(e) => set(f.key, e.target.value || undefined)}>
                  <option value="">—</option>
                  {f.options?.map((o) => <option key={o} value={o}>{o}</option>)}
                </Select>
              ) : <Input size="sm" type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'} step="any" value={String(v ?? '')} onChange={(e) => set(f.key, e.target.value)} />}
          </label>
        );
      })}
      {freeKeys.map((k) => (
        <label key={k} style={labelStyle}>{fieldLabel(def, k)}
          <span style={{ display: 'flex', gap: 6 }}>
            <Input size="sm" value={String(values[k] ?? '')} onChange={(e) => set(k, e.target.value)} />
            <Button type="button" variant="quiet" size="sm" aria-label={`Remove the ${fieldLabel(def, k)} field`} onClick={() => set(k, undefined)}>×</Button>
          </span>
        </label>
      ))}
      <div style={{ display: 'flex', gap: 6 }}>
        <Input size="sm" aria-label="A field of your own" placeholder="Add a field of your own" value={newKey} onChange={(e) => setNewKey(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addKey(); } }} />
        <Button type="button" variant="quiet" size="sm" onClick={addKey}>Add</Button>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <Button type="submit" size="sm" disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
        <Button type="button" variant="quiet" size="sm" onClick={onDone}>Cancel</Button>
        <Button type="button" variant="danger" size="sm" onClick={() => void remove()} style={{ marginLeft: 'auto' }}>Remove</Button>
      </div>
    </form>
  );
}
