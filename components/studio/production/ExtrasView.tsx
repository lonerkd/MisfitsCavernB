'use client';

import React, { useState } from 'react';
import { UsersRound, Plus, Trash2 } from 'lucide-react';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { SceneLinkField, useRecordTargets } from './RecordLinks';
import { sceneChip } from '@/lib/studio/record-links';
import EmptyState from '@/components/ui/EmptyState';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';

type ExtraEntry = { id: string; scene_ids?: string[]; scene: string; role: string; count: string; wardrobe: string; call: string; status: 'requested' | 'booked' | 'confirmed'; notes: string };
const STATUSES: ExtraEntry['status'][] = ['requested', 'booked', 'confirmed'];
const EMPTY: Omit<ExtraEntry, 'id'> = { scene: '', role: '', count: '', wardrobe: '', call: '', status: 'requested', notes: '' };

/** Background actors: who is needed in which scene, how many, in what wardrobe, and whether they are booked. */
export function ExtrasView() {
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('extras');
  const t = useRecordTargets();
  const [draft, setDraft] = useState<Omit<ExtraEntry, 'id'>>(EMPTY);

  const add = async () => {
    if (!draft.role.trim()) return;
    if (!(await save([...items, { ...draft, id: `ex-${Date.now()}` }]))) return;
    setDraft(EMPTY);
  };
  const setStatus = async (id: string, status: ExtraEntry['status']) => { await save(items.map((i) => (i.id === id ? { ...i, status } : i))); };

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<UsersRound size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.extras} title="Extras" purpose="Background performers booked for each scene." summary={<>{items.length} bookings · {items.filter((i) => i.status === 'confirmed').length} confirmed</>} />

      {canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <SceneLinkField scenes={t.scenes} loading={t.scenesLoading} failed={t.scenesFailed} onRetry={t.reloadScenes} sceneById={t.sceneById} ids={draft.scene_ids ?? []} text={draft.scene} onChange={(n) => setDraft({ ...draft, scene: n.text, scene_ids: n.ids })} placeholder="12" />
          <label className={s.field} style={{ flex: '1 1 180px' }}>
            <span className={s.label}>Role</span>
            <Input size="sm" value={draft.role} onChange={(e) => setDraft({ ...draft, role: e.target.value })} placeholder="Café patrons" />
          </label>
          <label className={s.field} style={{ flex: '0 0 110px' }}>
            <span className={s.label}>How many</span>
            <Input size="sm" value={draft.count} onChange={(e) => setDraft({ ...draft, count: e.target.value })} placeholder="12" />
          </label>
          <label className={s.field} style={{ flex: '1 1 140px' }}>
            <span className={s.label}>Wardrobe</span>
            <Input size="sm" value={draft.wardrobe} onChange={(e) => setDraft({ ...draft, wardrobe: e.target.value })} placeholder="Smart casual" />
          </label>
          <Button variant="primary" size="sm" onClick={add} disabled={!draft.role.trim()}>
            <Plus size={12} /> Log
          </Button>
        </div>
        <label className={s.field} style={{ marginTop: 8 }}>
          <span className={s.label}>Notes</span>
          <Textarea  value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} rows={2} />
        </label>
      </div>
      ) : <ReadOnlyNote reason={readOnlyReason} />}

      {items.length === 0 && <EmptyState icon={null} title="No extras booked yet" subtitle="Book background performers for each scene so the day's numbers are known." />}
      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {shown.map((m) => (
          <li key={m.id} className={s.panel} style={{ padding: 12 }}>
            <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, flex: 1, minWidth: 0 }}>{m.role}</span>
              {sceneChip(m, t.sceneById) && <span className={s.tagText}>Sc {sceneChip(m, t.sceneById)}</span>}
              {m.count && <span className={s.hint}>{m.count}</span>}
              {m.wardrobe && <span className={s.hint}>{m.wardrobe}</span>}
              <SteppedDisc compact label={`Status of ${m.role}`} value={m.status} disabled={!canWrite}
                options={STATUSES.map((st) => ({ value: st, label: st }))} onChange={(st) => void setStatus(m.id, st)} />
              {canWrite && <Button variant="quiet" size="sm" onClick={() => remove(m.id)} title="Delete"><Trash2 size={12} /></Button>}
            </div>
            {m.notes && <p className={s.hint} style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{m.notes}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
