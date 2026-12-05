'use client';

// A stash item's trigger word (wishlist 4.7): shown as `;word`, edited in place. Typing `;word` in the script and then
// Tab puts the snippet there (`lib/scriptos/snippets.ts`). Saved for everyone who opens the script; a word another
// snippet of the script already uses is refused and the old word stays.

import React, { useState } from 'react';
import { normalizeTrigger } from '@/lib/scriptos/snippets';
import { setStashTrigger, type StashItem } from '@/lib/scriptos/stash';

type Toast = (msg: string, kind?: 'success' | 'error' | 'info') => void;

export function StashTrigger({ item, onSaved, toast }: { item: StashItem; onSaved: (row: StashItem) => void; toast: Toast }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.trigger ?? '');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const raw = draft.trim();
    const next = raw ? normalizeTrigger(raw) : null;
    if (raw && !next) { toast('A trigger is one short word: letters, numbers, - or _ (up to 24).', 'error'); return; }
    if (next === (item.trigger ?? null)) { setEditing(false); return; }
    setSaving(true);
    try {
      onSaved(await setStashTrigger(item.id, next));
      toast(next ? `Type ;${next} then Tab to put this snippet in the script.` : 'Trigger removed.', 'success');
      setEditing(false);
    } catch (e) {
      toast(`Could not save the trigger: ${(e as Error).message}`, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <button
        onClick={() => { setDraft(item.trigger ?? ''); setEditing(true); }}
        aria-label={item.trigger ? `Trigger ;${item.trigger}: change it` : 'Give this snippet a trigger'}
        style={{ fontSize: 11, fontFamily: item.trigger ? 'var(--mono)' : undefined, background: 'transparent', border: 'none', color: item.trigger ? 'var(--fg-strong)' : 'var(--fg-muted)', cursor: 'pointer', padding: 0 }}
      >
        {item.trigger ? `;${item.trigger}` : '+ Trigger'}
      </button>
    );
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); void save(); }} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
      <span aria-hidden style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--fg-muted)' }}>;</span>
      <input
        autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} disabled={saving} maxLength={25}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); setEditing(false); } }}
        onBlur={() => { if (!saving && draft.trim().replace(/^;\s*/, '') === (item.trigger ?? '')) setEditing(false); }}
        aria-label="Trigger word for this snippet" placeholder="word"
        style={{ width: 90, fontSize: 11, fontFamily: 'var(--mono)', background: 'transparent', border: '1px solid rgba(var(--ink-rgb), 0.16)', borderRadius: 4, padding: '2px 6px', color: 'var(--fg-strong)' }}
      />
      <button type="submit" disabled={saving} aria-label="Save trigger" style={{ fontSize: 11, background: 'transparent', border: 'none', color: 'var(--accent)', cursor: 'pointer', padding: 0 }}>{saving ? 'Saving…' : 'Save'}</button>
    </form>
  );
}
