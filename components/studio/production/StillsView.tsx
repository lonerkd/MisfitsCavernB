'use client';

import React, { useState } from 'react';
import { Images, Plus, Trash2 } from 'lucide-react';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { LinkField, SceneLinkField, useLinkTargets, useRecordTargets } from './RecordLinks';
import { linkedName } from '@/lib/studio/record-links';
import { sceneChip } from '@/lib/studio/record-links';
import EmptyState from '@/components/ui/EmptyState';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';

type StillEntry = { id: string; scene_ids?: string[]; scene: string; frames: string; photographer: string; person_id?: string | null; subject: string; status: 'shot' | 'selected' | 'delivered'; notes: string };
const STATUSES: StillEntry['status'][] = ['shot', 'selected', 'delivered'];
const EMPTY: Omit<StillEntry, 'id'> = { scene: '', frames: '', photographer: '', subject: '', status: 'shot', notes: '' };

/** The unit photographer's log: which frames were taken in which scene, what is selected, what has gone to the client. */
export function StillsView() {
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('stills');
  const t = useRecordTargets();
  const links = useLinkTargets();
  const [draft, setDraft] = useState<Omit<StillEntry, 'id'>>(EMPTY);

  const add = async () => {
    if (!draft.subject.trim()) return;
    if (!(await save([...items, { ...draft, id: `st-${Date.now()}` }]))) return;
    setDraft(EMPTY);
  };
  const setStatus = async (id: string, status: StillEntry['status']) => { await save(items.map((i) => (i.id === id ? { ...i, status } : i))); };

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<Images size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.stills} title="Stills log" purpose="Stills photography: who shot what, and where the files are." summary={<>{items.length} entries · {items.filter((i) => i.status === 'delivered').length} delivered</>} />

      {canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <SceneLinkField scenes={t.scenes} loading={t.scenesLoading} failed={t.scenesFailed} onRetry={t.reloadScenes} sceneById={t.sceneById} ids={draft.scene_ids ?? []} text={draft.scene} onChange={(n) => setDraft({ ...draft, scene: n.text, scene_ids: n.ids })} placeholder="12" />
          <label className={s.field} style={{ flex: '1 1 180px' }}>
            <span className={s.label}>Subject</span>
            <Input size="sm" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} placeholder="Maya at the window" />
          </label>
          <label className={s.field} style={{ flex: '0 0 110px' }}>
            <span className={s.label}>Frames</span>
            <Input size="sm" value={draft.frames} onChange={(e) => setDraft({ ...draft, frames: e.target.value })} placeholder="0412–0440" />
          </label>
          <LinkField label="Photographer" options={links.people} id={draft.person_id} text={draft.photographer} placeholder="Name" otherLabel="Someone not on the crew…" flex="1 1 160px"
            onChange={(n) => setDraft({ ...draft, person_id: n.id, photographer: n.text })} />
          <Button variant="primary" size="sm" onClick={add} disabled={!draft.subject.trim()}>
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
        {shown.map((m) => (
          <li key={m.id} className={s.panel} style={{ padding: 12 }}>
            <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, flex: 1, minWidth: 0 }}>{m.subject}</span>
              {sceneChip(m, t.sceneById) && <span className={s.tagText}>Sc {sceneChip(m, t.sceneById)}</span>}
              {m.frames && <span className={s.hint}>{m.frames}</span>}
              {linkedName(m.person_id, m.photographer, links.personById) && <span className={s.hint}>{linkedName(m.person_id, m.photographer, links.personById)}</span>}
              <SteppedDisc compact label={`Status of ${m.subject}`} value={m.status} disabled={!canWrite}
                options={STATUSES.map((st) => ({ value: st, label: st }))} onChange={(st) => void setStatus(m.id, st)} />
              {canWrite && <Button variant="quiet" size="sm" onClick={() => remove(m.id)} title="Delete"><Trash2 size={12} /></Button>}
            </div>
            {m.notes && <p className={s.hint} style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{m.notes}</p>}
          </li>
        ))}
      </ul>
      {items.length === 0 && <EmptyState icon={null} title="No stills logged yet" subtitle="Log who shot what and where the files are, so the marketing set can be found." />}
      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}
    </div>
  );
}
