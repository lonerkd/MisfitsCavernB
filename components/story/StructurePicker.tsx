'use client';
import React from 'react';
import { getStructure, structuresFor, type StoryStructure } from '@/lib/story/structures';
import type { CreativeForm } from '@/lib/story/forms';

/** The structures the project's form is offered (a song gets song forms, a game level flow); the current choice always stays listed. */
export function StructurePicker({ value, onChange, form }: { value: string; onChange: (id: string) => void; form?: CreativeForm }) {
  return (
    <select
      aria-label="Story structure"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{ background: 'var(--bg-2)', color: 'var(--fg)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 8px' }}
    >
      {structuresFor(form, value).map((s: StoryStructure) => (
        <option key={s.id} value={s.id}>{s.name}</option>
      ))}
    </select>
  );
}

export { getStructure };
