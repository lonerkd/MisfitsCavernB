'use client';

import React, { useMemo, useState } from 'react';
import { AudioWaveform, Plus, Trash2 } from 'lucide-react';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { SceneLinkField, useRecordTargets } from './RecordLinks';
import { sceneChip } from '@/lib/studio/record-links';
import { SPOT_KINDS, SPOT_STATUSES, spotSummary, type Spot } from '@/lib/studio/spotting';
import EmptyState from '@/components/ui/EmptyState';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { FilterBar } from '@/components/ui/FilterBar';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';

const BLANK: Omit<Spot, 'id'> = { scene: '', tc: '', kind: 'effect', note: '', source: '', status: 'to spot' };

/** The sound spotting list: what the sound department must create, find or fix, scene by scene, and how far along each item is. */
export function SpottingView() {
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('spotting');
  const t = useRecordTargets();
  const [draft, setDraft] = useState<Omit<Spot, 'id'>>(BLANK);
  const [filter, setFilter] = useState<'all' | Spot['status']>('all');

  const sum = useMemo(() => spotSummary(items), [items]);
  const list = useMemo(() => (filter === 'all' ? shown : shown.filter((i) => i.status === filter)), [shown, filter]);

  const add = async () => {
    if (!draft.note.trim()) return;
    if (!(await save([...items, { ...draft, id: `spot-${Date.now()}` }]))) return;
    setDraft({ ...BLANK, kind: draft.kind, scene: draft.scene, scene_ids: draft.scene_ids });
  };
  const patch = async (id: string, p: Partial<Spot>) => { await save(items.map((i) => (i.id === id ? { ...i, ...p } : i))); };

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<AudioWaveform size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.spotting} title="Sound spotting"
        purpose="What sound must create, find or fix, scene by scene."
        summary={<>{sum.total} items · {sum.done} done{sum.scenes ? ` · ${sum.scenes} scenes` : ''}{sum.byKind.length ? ` · ${sum.byKind.map(([k, n]) => `${n} ${k}`).join(', ')}` : ''}</>}
        progress={sum.total ? { value: sum.done, of: sum.total, label: 'approved' } : null} />

      {canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <SceneLinkField scenes={t.scenes} loading={t.scenesLoading} failed={t.scenesFailed} onRetry={t.reloadScenes} sceneById={t.sceneById} ids={draft.scene_ids ?? []} text={draft.scene} onChange={(n) => setDraft({ ...draft, scene: n.text, scene_ids: n.ids })} placeholder="12" />
          <label className={s.field} style={{ flex: '0 0 90px' }}><span className={s.label}>Time</span>
            <Input size="sm" value={draft.tc} onChange={(e) => setDraft({ ...draft, tc: e.target.value })} placeholder="0:42" /></label>
          <label className={s.field} style={{ flex: '0 0 140px' }}><span className={s.label}>Type</span>
            <Select size="sm" value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as Spot['kind'] })}>
              {SPOT_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}</Select></label>
          <label className={s.field} style={{ flex: '1 1 240px' }}><span className={s.label}>What is needed</span>
            <Input size="sm" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="Rain on a tin roof, building" /></label>
          <label className={s.field} style={{ flex: '1 1 140px' }}><span className={s.label}>Source</span>
            <Input size="sm" value={draft.source} onChange={(e) => setDraft({ ...draft, source: e.target.value })} placeholder="Library, record, Foley" /></label>
          <Button variant="primary" size="sm" onClick={() => void add()} disabled={!draft.note.trim()}><Plus size={12} /> Add</Button>
        </div>
      </div>
      ) : <ReadOnlyNote reason={readOnlyReason} />}

      {items.length > 0 && (
        <FilterBar label="Filter by status" groups={[{ name: 'Status', value: filter, onChange: setFilter, options: (['all', ...SPOT_STATUSES] as const).map((st) => ({ value: st, label: st === 'all' ? 'All' : st, count: st === 'all' ? shown.length : shown.filter((i) => i.status === st).length })) }]} />
      )}

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {list.map((i) => (
          <li key={i.id} className={s.panel} style={{ padding: 12 }}>
            <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              {sceneChip(i, t.sceneById) && <span className={s.tagText}>Sc {sceneChip(i, t.sceneById)}</span>}
              {i.tc && <span className={s.hint}>{i.tc}</span>}
              <span className={s.tagText}>{i.kind}</span>
              <span style={{ flex: '1 1 220px' }}>{i.note}</span>
              {i.source && <span className={s.hint}>{i.source}</span>}
              <SteppedDisc compact label={`Status of ${i.note}`} value={i.status} disabled={!canWrite}
                options={SPOT_STATUSES.map((st) => ({ value: st, label: st }))} onChange={(st) => void patch(i.id, { status: st })} />
              {canWrite && <Button variant="quiet" size="sm" onClick={() => remove(i.id)} aria-label={`Delete ${i.note}`}><Trash2 size={12} /></Button>}
            </div>
          </li>
        ))}
      </ul>
      {items.length === 0 && <EmptyState icon={null} title="No spotting notes yet" subtitle="Note where music and sound effects go so post can build the sound plan." />}
      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}
    </div>
  );
}
