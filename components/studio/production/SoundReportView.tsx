'use client';

import React, { useState } from 'react';
import { Mic, Plus } from 'lucide-react';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { SceneLinkField, useRecordTargets } from './RecordLinks';
import { sceneChip } from '@/lib/studio/record-links';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { Button } from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import { RecordInlineEdit, RecordRowActions } from './RecordInlineEdit';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';

type SoundEntry = { id: string; scene_ids?: string[]; character_id?: string | null; scene: string; take: string; mic: string; wildTrack: string; roomTone: string; notes: string };

export function SoundReportView() {
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('soundReports');
  const t = useRecordTargets();
  const [draft, setDraft] = useState<Omit<SoundEntry, 'id'>>({
    scene: '',
    take: '',
    mic: '',
    wildTrack: '',
    roomTone: '',
    notes: '',
  });

  const [editing, setEditing] = useState<string | null>(null);
  const add = async () => {
    if (!draft.take.trim()) return;
    if (!(await save([...items, { ...draft, id: `snd-${Date.now()}` }]))) return;
    setDraft({ scene: '', take: '', mic: '', wildTrack: '', roomTone: '', notes: '' });
  };

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<Mic size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.sound} title="Sound report" purpose="Sound reports: rolls, takes and notes for post." summary={<>{items.length} takes logged</>} />

      {canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <SceneLinkField scenes={t.scenes} loading={t.scenesLoading} failed={t.scenesFailed} onRetry={t.reloadScenes} sceneById={t.sceneById} ids={draft.scene_ids ?? []} text={draft.scene} onChange={(n) => setDraft({ ...draft, scene: n.text, scene_ids: n.ids })} placeholder="12" />
          <label className={s.field} style={{ flex: '0 0 100px' }}>
            <span className={s.label}>Take</span>
            <Input size="sm" value={draft.take} onChange={(e) => setDraft({ ...draft, take: e.target.value })} placeholder="1A" />
          </label>
          <label className={s.field} style={{ flex: '1 1 160px' }}>
            <span className={s.label}>Mic / input</span>
            <Input size="sm" value={draft.mic} onChange={(e) => setDraft({ ...draft, mic: e.target.value })} placeholder="Boom + lav" />
          </label>
          <label className={s.field} style={{ flex: '1 1 160px' }}>
            <span className={s.label}>Wild track</span>
            <Input size="sm" value={draft.wildTrack} onChange={(e) => setDraft({ ...draft, wildTrack: e.target.value })} placeholder="Ambience" />
          </label>
          <label className={s.field} style={{ flex: '1 1 160px' }}>
            <span className={s.label}>Room tone</span>
            <Input size="sm" value={draft.roomTone} onChange={(e) => setDraft({ ...draft, roomTone: e.target.value })} placeholder="30s" />
          </label>
          <Button variant="primary" size="sm" onClick={add} disabled={!draft.take.trim()}>
            <Plus size={12} /> Log
          </Button>
        </div>
        <label className={s.field} style={{ marginTop: 8 }}>
          <span className={s.label}>Notes</span>
          <Textarea  value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} rows={2} />
        </label>
      </div>
      ) : <ReadOnlyNote reason={readOnlyReason} />}

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {shown.map((s2) => (
          <li key={s2.id} className={s.panel} style={{ padding: 12 }}>
            {editing === s2.id ? (
              <RecordInlineEdit record={s2} required="take" fields={[{ key: 'scene', label: 'Scene' }, { key: 'take', label: 'Take' }, { key: 'mic', label: 'Mic / input' }, { key: 'wildTrack', label: 'Wild track' }, { key: 'roomTone', label: 'Room tone' }, { key: 'notes', label: 'Notes', long: true }]} onCancel={() => setEditing(null)}
                onSave={(next) => save(items.map((x) => (x.id === next.id ? next : x)))} />
            ) : (<>
            <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {sceneChip(s2, t.sceneById) && <span className={s.tagText}>Sc {sceneChip(s2, t.sceneById)}</span>}
              <span style={{ fontWeight: 600 }}>{s2.take}</span>
              {s2.mic && <span className={s.hint}>{s2.mic}</span>}
              {s2.wildTrack && <span className={s.hint}>Wild: {s2.wildTrack}</span>}
              {s2.roomTone && <span className={s.hint}>RT: {s2.roomTone}</span>}
              {canWrite && (
              <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 4 }}>
                <RecordRowActions onEdit={() => setEditing(s2.id)} onDelete={() => remove(s2.id)} />
              </span>
              )}
            </div>
            {s2.notes && <p className={s.hint} style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{s2.notes}</p>}
          </>)}
          </li>
        ))}
      </ul>
      {items.length === 0 && <EmptyState icon={null} title="No takes logged yet" subtitle="Log each take with its mic, wild track and room tone so post knows what exists." />}
      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}
    </div>
  );
}
