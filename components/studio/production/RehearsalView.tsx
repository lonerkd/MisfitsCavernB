'use client';

import React, { useState } from 'react';
import { CalendarDays, Plus } from 'lucide-react';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { LinkField, SceneLinkField, useLinkTargets, useRecordTargets } from './RecordLinks';
import { linkedName } from '@/lib/studio/record-links';
import { sceneChip } from '@/lib/studio/record-links';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import EmptyState from '@/components/ui/EmptyState';
import { RecordInlineEdit, RecordRowActions } from './RecordInlineEdit';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';

type RehearsalEntry = { id: string; scene_ids?: string[]; character_id?: string | null; date: string; time: string; location: string; location_id?: string | null; participants: string; scenes: string; notes: string };

export function RehearsalView() {
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('rehearsals');
  const [editing, setEditing] = useState<string | null>(null);
  const t = useRecordTargets();
  const links = useLinkTargets();
  const [draft, setDraft] = useState<Omit<RehearsalEntry, 'id'>>({
    date: new Date().toISOString().slice(0, 10),
    time: '10:00',
    location: '',
    participants: '',
    scenes: '',
    notes: '',
  });

  const add = async () => {
    if (!draft.date) return;
    if (!(await save([...items, { ...draft, id: `r-${Date.now()}` }]))) return;
    setDraft({ date: new Date().toISOString().slice(0, 10), time: '10:00', location: '', participants: '', scenes: '', notes: '' });
  };

  const sorted = [...shown].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<CalendarDays size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.rehearsal} title="Rehearsals" purpose="Rehearsals: dates, who is called and the notes." summary={<>{items.length} scheduled</>} />

      {canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label className={s.field} style={{ flex: '0 0 120px' }}>
            <span className={s.label}>Date</span>
            <Input type="date" size="sm" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
          </label>
          <label className={s.field} style={{ flex: '0 0 90px' }}>
            <span className={s.label}>Time</span>
            <Input type="time" size="sm" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} />
          </label>
          <LinkField label="Location" options={links.places} id={draft.location_id} text={draft.location} placeholder="Rehearsal room" otherLabel="A place not in Locations yet…" flex="1 1 160px"
            onChange={(n) => setDraft({ ...draft, location_id: n.id, location: n.text })} />
          <label className={s.field} style={{ flex: '1 1 160px' }}>
            <span className={s.label}>Participants</span>
            <Input size="sm" value={draft.participants} onChange={(e) => setDraft({ ...draft, participants: e.target.value })} placeholder="Cast names" />
          </label>
          <SceneLinkField label="Scenes" scenes={t.scenes} loading={t.scenesLoading} failed={t.scenesFailed} onRetry={t.reloadScenes} sceneById={t.sceneById} ids={draft.scene_ids ?? []} text={draft.scenes} onChange={(n) => setDraft({ ...draft, scenes: n.text, scene_ids: n.ids })} placeholder="1, 4, 7" />
          <Button variant="primary" size="sm" onClick={add}>
            <Plus size={12} /> Schedule
          </Button>
        </div>
        <label className={s.field} style={{ marginTop: 8 }}>
          <span className={s.label}>Notes</span>
          <Textarea  value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} rows={2} />
        </label>
      </div>
      ) : <ReadOnlyNote reason={readOnlyReason} />}

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {sorted.map((r) => (
          <li key={r.id} className={s.panel} style={{ padding: 12 }}>
            {editing === r.id ? (
              <RecordInlineEdit record={r} required="date" fields={[{ key: 'date', label: 'Date' }, { key: 'time', label: 'Time' }, { key: 'location', label: 'Location' }, { key: 'participants', label: 'Cast called' }, { key: 'scenes', label: 'Scenes' }, { key: 'notes', label: 'Notes', long: true }]} onCancel={() => setEditing(null)}
                onSave={(next) => save(items.map((x) => (x.id === next.id ? next : x)))} />
            ) : (<>
            <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontWeight: 600 }}>{r.date}</span>
              <span className={s.tagText}>{r.time}</span>
              {linkedName(r.location_id, r.location, links.placeById) && <span className={s.hint}>{linkedName(r.location_id, r.location, links.placeById)}</span>}
              {canWrite && (
              <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 4 }}>
                <RecordRowActions onEdit={() => setEditing(r.id)} onDelete={() => remove(r.id)} />
              </span>
              )}
            </div>
            {r.participants && <p className={s.hint} style={{ marginTop: 4 }}><b>Cast:</b> {r.participants}</p>}
            {sceneChip(r, t.sceneById) && <p className={s.hint} style={{ marginTop: 2 }}><b>Scenes:</b> {sceneChip(r, t.sceneById)}</p>}
            {r.notes && <p className={s.hint} style={{ marginTop: 2, whiteSpace: 'pre-wrap' }}>{r.notes}</p>}
          </>)}
          </li>
        ))}
      </ul>
      {items.length === 0 && <EmptyState icon={null} title="No rehearsals scheduled yet" subtitle="Schedule a rehearsal with its date, who is called and the scenes to run." />}
      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}
    </div>
  );
}
