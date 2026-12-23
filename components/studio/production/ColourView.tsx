'use client';

// Colour: the looks a film is graded to, each with the scenes it covers, its LUT or reference and where it stands. The colour-grade
// step of the finishing path reads its notes and export; this is where the grade is planned. Rows are `project_items` of kind
// "look" (lib/os/finish-tools.ts). Saving is for the owner and the people who shape the project (the table's own rule).
import React, { useState } from 'react';
import { Palette, Plus, Trash2 } from 'lucide-react';
import { useStudio } from '../StudioContext';
import EmptyState from '@/components/ui/EmptyState';
import { SkeletonList } from '@/components/ui/Skeleton';
import { ToolHeader } from '../ToolHeader';
import { LOOK_STATUSES, lookGaps, lookSummary } from '@/lib/os/finish-tools';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import type { Fields } from '@/lib/os/kinds';
import { useKindItems } from './useKindItems';
import s from '../studio.module.css';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

const LOOK = 'look';

export function ColourView() {
  const { project } = useStudio();
  const { rows, status, reload, add, change, remove } = useKindItems(LOOK);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  if (status === 'loading') return <div className={s.stack}><SkeletonList label="Loading the looks" rows={3} height={56} /></div>;
  if (status === 'error') return <div className={s.panel}><p role="alert" className={s.hint}>Could not load the looks. <Button type="button" variant="quiet" size="sm" onClick={() => void reload()}>Try again</Button></p></div>;

  const text = (v: unknown) => (typeof v === 'string' ? v : '');
  const setField = (row: (typeof rows)[number], key: string, value: string) => change(row, { fields: { ...row.fields, [key]: value } as Fields });

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<Palette size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.colour} title="Colour" purpose="The looks the film is graded to: which scenes, the LUT or reference, and whether the director has approved it."
        accent={project.accent_color} summary={<>{lookSummary(rows)}</>} />
      <form className={s.row} style={{ gap: 8 }} onSubmit={async (e) => { e.preventDefault(); if (!name.trim() || busy) return; setBusy(true); if (await add(name.trim(), { status: LOOK_STATUSES[0] })) setName(''); setBusy(false); }}>
        <label className={s.srOnly} htmlFor="look-name">Name of the look</label>
        <Input id="look-name" size="sm" style={{ flex: 1 }} placeholder="A look: “Warm interiors”, “Night exteriors”…" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        <Button type="submit" variant="primary" size="sm" disabled={!name.trim() || busy}><Plus size={12} /> Add look</Button>
      </form>
      {status === 'ready' && rows.length === 0 && <EmptyState icon={null} title="No looks yet" subtitle="Add one for each way the film is graded; the colour-grade step then has something to be checked against." />}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {rows.map((r) => (
          <li key={r.id} className={s.panel} style={{ padding: 12 }}>
            <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
              <span style={{ fontWeight: 600, flex: '1 1 160px' }}>{r.label}</span>
              <label className={s.field} style={{ flex: '1 1 140px' }}><span className={s.label}>Scenes</span>
                <Input size="sm" defaultValue={text(r.fields.scenes)} placeholder="1–12, 30" maxLength={200} onBlur={(e) => { if (e.target.value !== text(r.fields.scenes)) void setField(r, 'scenes', e.target.value); }} /></label>
              <label className={s.field} style={{ flex: '1 1 160px' }}><span className={s.label}>LUT / reference</span>
                <Input size="sm" defaultValue={text(r.fields.lut)} placeholder="Kodak 2383 print, ref frame…" maxLength={200} onBlur={(e) => { if (e.target.value !== text(r.fields.lut)) void setField(r, 'lut', e.target.value); }} /></label>
              {/* Ordered states ride the stepped disc (owner, 2026-12-11): Planned → Approved is a dial, not a dropdown. */}
              <span className={s.field} style={{ flex: '0 0 auto' }}><span className={s.label}>Status</span>
                <SteppedDisc
                  label={`Status of ${r.label}`}
                  value={(text(r.fields.status) || LOOK_STATUSES[0]) as (typeof LOOK_STATUSES)[number]}
                  options={LOOK_STATUSES.map((st) => ({ value: st, label: st }))}
                  onChange={(st) => void setField(r, 'status', st)}
                /></span>
              <Button type="button" variant="quiet" size="sm" aria-label={`Remove ${r.label}`} onClick={() => void remove(r, 'look')}><Trash2 size={12} /></Button>
            </div>
            <label className={s.field} style={{ marginTop: 8 }}><span className={s.label}>Notes</span>
              <Input size="sm" defaultValue={text(r.fields.notes)} placeholder="Contrast, skin tones, what to protect" maxLength={400} onBlur={(e) => { if (e.target.value !== text(r.fields.notes)) void setField(r, 'notes', e.target.value); }} /></label>
            {lookGaps(r).length > 0 && <p className={s.hint} style={{ marginTop: 6 }}>Still to say: {lookGaps(r).join(' and ')}.</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
