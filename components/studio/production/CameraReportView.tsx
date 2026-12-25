'use client';

import React, { useState } from 'react';
import { Camera, Plus } from 'lucide-react';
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

type CameraEntry = { id: string; scene_ids?: string[]; character_id?: string | null; scene: string; shot: string; lens: string; tStop: string; filter: string; camera: string; media: string; notes: string };

export function CameraReportView() {
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('cameraReports');
  const t = useRecordTargets();
  const [draft, setDraft] = useState<Omit<CameraEntry, 'id'>>({
    scene: '',
    shot: '',
    lens: '',
    tStop: '',
    filter: '',
    camera: '',
    media: '',
    notes: '',
  });

  const [editing, setEditing] = useState<string | null>(null);
  const add = async () => {
    if (!draft.shot.trim()) return;
    if (!(await save([...items, { ...draft, id: `cam-${Date.now()}` }]))) return;
    setDraft({ scene: '', shot: '', lens: '', tStop: '', filter: '', camera: '', media: '', notes: '' });
  };

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<Camera size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.camera} title="Camera report" purpose="Camera reports: mags, takes and notes for the lab." summary={<>{items.length} shots logged</>} />

      {canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <SceneLinkField scenes={t.scenes} loading={t.scenesLoading} failed={t.scenesFailed} onRetry={t.reloadScenes} sceneById={t.sceneById} ids={draft.scene_ids ?? []} text={draft.scene} onChange={(n) => setDraft({ ...draft, scene: n.text, scene_ids: n.ids })} placeholder="12" />
          <label className={s.field} style={{ flex: '0 0 100px' }}>
            <span className={s.label}>Shot</span>
            <Input size="sm" value={draft.shot} onChange={(e) => setDraft({ ...draft, shot: e.target.value })} placeholder="A1" />
          </label>
          <label className={s.field} style={{ flex: '1 1 120px' }}>
            <span className={s.label}>Lens</span>
            <Input size="sm" value={draft.lens} onChange={(e) => setDraft({ ...draft, lens: e.target.value })} placeholder="35mm" />
          </label>
          <label className={s.field} style={{ flex: '0 0 80px' }}>
            <span className={s.label}>T-stop</span>
            <Input size="sm" value={draft.tStop} onChange={(e) => setDraft({ ...draft, tStop: e.target.value })} placeholder="2.8" />
          </label>
          <label className={s.field} style={{ flex: '0 0 100px' }}>
            <span className={s.label}>Filter</span>
            <Input size="sm" value={draft.filter} onChange={(e) => setDraft({ ...draft, filter: e.target.value })} placeholder="ND.6" />
          </label>
          <label className={s.field} style={{ flex: '0 0 120px' }}>
            <span className={s.label}>Camera</span>
            <Input size="sm" value={draft.camera} onChange={(e) => setDraft({ ...draft, camera: e.target.value })} placeholder="Alexa Mini" />
          </label>
          <label className={s.field} style={{ flex: '0 0 120px' }}>
            <span className={s.label}>Media card</span>
            <Input size="sm" value={draft.media} onChange={(e) => setDraft({ ...draft, media: e.target.value })} placeholder="Card 3" />
          </label>
          <Button variant="primary" size="sm" onClick={add} disabled={!draft.shot.trim()}>
            <Plus size={12} /> Log
          </Button>
        </div>
        <label className={s.field} style={{ marginTop: 8 }}>
          <span className={s.label}>Notes</span>
          <Textarea  value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} rows={2} />
        </label>
      </div>
      ) : <ReadOnlyNote reason={readOnlyReason} />}

      {items.length === 0 && <EmptyState icon={null} title="No camera reports yet" subtitle="Log each shot with its lens, stop and media card so the DIT and editor can trace it." />}
      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {shown.map((c) => (
          <li key={c.id} className={s.panel} style={{ padding: 12 }}>
            {editing === c.id ? (
              <RecordInlineEdit record={c} required="shot" fields={[{ key: 'scene', label: 'Scene' }, { key: 'shot', label: 'Shot' }, { key: 'lens', label: 'Lens' }, { key: 'tStop', label: 'T-stop' }, { key: 'filter', label: 'Filter' }, { key: 'camera', label: 'Camera' }, { key: 'media', label: 'Media' }, { key: 'notes', label: 'Notes', long: true }]} onCancel={() => setEditing(null)}
                onSave={(next) => save(items.map((x) => (x.id === next.id ? next : x)))} />
            ) : (<>
            <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {sceneChip(c, t.sceneById) && <span className={s.tagText}>Sc {sceneChip(c, t.sceneById)}</span>}
              <span style={{ fontWeight: 600 }}>{c.shot}</span>
              {c.lens && <span className={s.hint}>{c.lens}</span>}
              {c.tStop && <span className={s.hint}>T{c.tStop}</span>}
              {c.filter && <span className={s.hint}>{c.filter}</span>}
              {c.camera && <span className={s.hint}>{c.camera}</span>}
              {c.media && <span className={s.tagText}>{c.media}</span>}
              {canWrite && (
              <span style={{ marginLeft: 'auto', display: 'inline-flex', gap: 4 }}>
                <RecordRowActions onEdit={() => setEditing(c.id)} onDelete={() => remove(c.id)} />
              </span>
              )}
            </div>
            {c.notes && <p className={s.hint} style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{c.notes}</p>}
          </>)}
          </li>
        ))}
      </ul>
    </div>
  );
}
