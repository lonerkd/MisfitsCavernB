'use client';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import React, { useState } from 'react';
import type { Relationship } from '@/lib/characters/depth';

export function RelationshipMap({ relationships, onChange }: { relationships: Relationship[]; onChange: (r: Relationship[]) => void }) {
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [kind, setKind] = useState('ally');
  const add = () => {
    if (!a.trim() || !b.trim()) return;
    onChange([...relationships, { a: a.trim(), b: b.trim(), kind, note: '' }]);
    setA(''); setB('');
  };
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {relationships.map((r, i) => (
        <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12 }}>
          <strong>{r.a}</strong>
          <span style={{ color: 'var(--fg-muted)' }}>{r.kind}</span>
          <strong>{r.b}</strong>
          <Button type="button" onClick={() => onChange(relationships.filter((_, j) => j !== i))} variant="ghost" size="sm" style={{ marginLeft: 'auto' }} aria-label="Remove">×</Button>
        </div>
      ))}
      <div style={{ display: 'flex', gap: 6 }}>
        <input value={a} onChange={(e) => setA(e.target.value)} placeholder="Character A" style={{ flex: 1, background: 'var(--bg-2)', color: 'var(--fg)', border: '1px solid var(--border)', borderRadius: 8, padding: 4 }} />
        <Select value={kind} onChange={(e) => setKind(e.target.value)} size="sm">
          {['ally', 'rival', 'family', 'romance', 'mentor', 'other'].map((k) => <option key={k} value={k}>{k}</option>)}
        </Select>
        <input value={b} onChange={(e) => setB(e.target.value)} placeholder="Character B" style={{ flex: 1, background: 'var(--bg-2)', color: 'var(--fg)', border: '1px solid var(--border)', borderRadius: 8, padding: 4 }} />
        <Button type="button" onClick={add} variant="primary" size="sm">Add</Button>
      </div>
    </div>
  );
}
