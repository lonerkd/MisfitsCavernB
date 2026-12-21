'use client';
import { Select } from '@/components/ui/Select';
import React from 'react';
import { getStructure, structuresFor, type StoryStructure } from '@/lib/story/structures';
import type { CreativeForm } from '@/lib/story/forms';

/** The structures the project's form is offered (a song gets song forms, a game level flow); the current choice always stays listed. */
export function StructurePicker({ value, onChange, form }: { value: string; onChange: (id: string) => void; form?: CreativeForm }) {
  return (
    <Select
      aria-label="Story structure"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      size="sm"
    >
      {structuresFor(form, value).map((s: StoryStructure) => (
        <option key={s.id} value={s.id}>{s.name}</option>
      ))}
    </Select>
  );
}

export { getStructure };
