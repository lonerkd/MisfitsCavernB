'use client';

// Correcting a logged record in place (P4, backlog 3.58). The report logs (camera, sound, makeup, rehearsal) were add-and-delete
// only, so a typo in a take or a changed time meant deleting the record and typing it again on set. One small form over the
// fields a record shows; the view's own `save` writes it, so errors, undo and offline queueing are the ones it already has.
import React, { useState } from 'react';
import { X, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import s from '../studio.module.css';

export interface InlineField<T> { key: keyof T & string; label: string; long?: boolean }

export function RecordInlineEdit<T extends { id: string }>({ record, fields, required, onSave, onCancel }: {
  record: T;
  fields: Array<InlineField<T>>;
  /** The field that must not be blank (the record's name: a take, a shot, a look, a date). */
  required: keyof T & string;
  onSave: (next: T) => Promise<boolean> | boolean;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<T>(record);
  const [busy, setBusy] = useState(false);
  const text = (k: keyof T & string) => String((draft as Record<string, unknown>)[k] ?? '');
  const set = (k: keyof T & string, v: string) => setDraft({ ...draft, [k]: v });
  const blank = text(required).trim() === '';
  const submit = async () => {
    if (blank || busy) return;
    setBusy(true);
    try { if (await onSave(draft)) onCancel(); } finally { setBusy(false); }
  };
  return (
    <form className={s.stack} style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); void submit(); }} aria-label="Edit this record">
      <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        {fields.map((f) => (
          <label key={f.key} className={s.field} style={{ flex: f.long ? '1 1 100%' : '1 1 140px' }}>
            <span className={s.label}>{f.label}</span>
            {f.long
              ? <Textarea value={text(f.key)} rows={2} onChange={(e) => set(f.key, e.target.value)} />
              : <Input size="sm" value={text(f.key)} onChange={(e) => set(f.key, e.target.value)} />}
          </label>
        ))}
      </div>
      <div className={s.row} style={{ gap: 8 }}>
        <Button type="submit" variant="primary" size="sm" disabled={blank || busy}>Save</Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}><X size={12} aria-hidden /> Cancel</Button>
      </div>
    </form>
  );
}

/** The Edit and Delete buttons at the end of a logged record's row. */
export function RecordRowActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <>
      {[{ Icon: Pencil, label: 'Edit', run: onEdit }, { Icon: Trash2, label: 'Delete', run: onDelete }].map(({ Icon, label, run }) => (
        <Button key={label} variant="quiet" size="sm" onClick={run} title={label} aria-label={label}><Icon size={12} /></Button>
      ))}
    </>
  );
}
