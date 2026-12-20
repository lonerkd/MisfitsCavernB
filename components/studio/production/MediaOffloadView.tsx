'use client';

import React, { useMemo, useState } from 'react';
import { HardDrive, Plus, Trash2 } from 'lucide-react';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { OffloadsFromReports } from './OffloadsFromReports';
import { useLinkTargets } from './RecordLinks';
import { shootDayOn } from '@/lib/studio/record-links';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { FilterBar } from '@/components/ui/FilterBar';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { todayLocal } from '@/lib/studio/day-path';
import { Button } from '@/components/ui/Button';

type MediaEntry = { id: string; shoot_day_id?: string | null; date?: string; card: string; camera: string; size: string; checksum: string; destination: string; status: 'pending' | 'verified' | 'archived' };

const STATUSES: MediaEntry['status'][] = ['pending', 'verified', 'archived'];

export function MediaOffloadView() {
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('mediaOffloads');
  // An offload is dated; the shoot day it belongs to follows from the schedule (the one day with that date), never typed.
  const links = useLinkTargets();
  const [draft, setDraft] = useState<Omit<MediaEntry, 'id'>>({
    date: todayLocal(),
    card: '',
    camera: '',
    size: '',
    checksum: '',
    destination: '',
    status: 'pending',
  });
  const [filter, setFilter] = useState<'all' | MediaEntry['status']>('all');

  const filtered = useMemo(() => (filter === 'all' ? shown : shown.filter((i) => i.status === filter)), [shown, filter]);

  const add = async () => {
    if (!draft.card.trim()) return;
    if (!(await save([...items, { ...draft, shoot_day_id: shootDayOn(draft.date ?? '', links.shootDays), id: `mo-${Date.now()}` }]))) return;
    setDraft({ date: todayLocal(), card: '', camera: '', size: '', checksum: '', destination: '', status: 'pending' });
  };

  const updateStatus = async (id: string, status: MediaEntry['status']) => {
    await save(items.map((i) => (i.id === id ? { ...i, status } : i)));
  };

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<HardDrive size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.mediaoffload} title="Media offload log" purpose="Cards offloaded, checksums verified and backups made." summary={<>{items.length} cards · {items.filter((i) => i.status === 'verified').length} verified</>} actions={<FilterBar label="Filter by status" groups={[{ name: 'Status', value: filter, onChange: setFilter, options: (['all', ...STATUSES] as const).map((st) => ({ value: st, label: st === 'all' ? 'All' : st, count: st === 'all' ? shown.length : shown.filter((i) => i.status === st).length })) }]} />} />

      {canWrite && <OffloadsFromReports items={items} save={save} />}

      {canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label className={s.field} style={{ flex: '0 0 140px' }}>
            <span className={s.label}>Offloaded on</span>
            <input className={s.input} type="date" value={draft.date ?? ''} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
            {shootDayOn(draft.date ?? '', links.shootDays) && <span className={s.hint} role="status">{links.shootDayById.get(shootDayOn(draft.date ?? '', links.shootDays) ?? '')?.label}</span>}
          </label>
          <label className={s.field} style={{ flex: '0 0 100px' }}>
            <span className={s.label}>Card</span>
            <input className={s.input} value={draft.card} onChange={(e) => setDraft({ ...draft, card: e.target.value })} placeholder="Card 3" />
          </label>
          <label className={s.field} style={{ flex: '0 0 120px' }}>
            <span className={s.label}>Camera</span>
            <input className={s.input} value={draft.camera} onChange={(e) => setDraft({ ...draft, camera: e.target.value })} placeholder="A-cam" />
          </label>
          <label className={s.field} style={{ flex: '0 0 90px' }}>
            <span className={s.label}>Size (GB)</span>
            <input className={s.input} value={draft.size} onChange={(e) => setDraft({ ...draft, size: e.target.value })} placeholder="128" />
          </label>
          <label className={s.field} style={{ flex: '1 1 160px' }}>
            <span className={s.label}>Checksum</span>
            <input className={s.input} value={draft.checksum} onChange={(e) => setDraft({ ...draft, checksum: e.target.value })} placeholder="md5…" />
          </label>
          <label className={s.field} style={{ flex: '1 1 160px' }}>
            <span className={s.label}>Destination</span>
            <input className={s.input} value={draft.destination} onChange={(e) => setDraft({ ...draft, destination: e.target.value })} placeholder="RAID 1" />
          </label>
          <Button variant="primary" size="sm" onClick={add} disabled={!draft.card.trim()}>
            <Plus size={12} /> Log
          </Button>
        </div>
      </div>
      ) : <ReadOnlyNote reason={readOnlyReason} />}

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {filtered.map((m) => (
          <li key={m.id} className={s.panel} style={{ padding: 12 }}>
            <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontWeight: 600 }}>{m.card}</span>
              <span className={s.hint}>{m.date ?? 'no date'}</span>
              {m.shoot_day_id && links.shootDayById.get(m.shoot_day_id) && <span className={s.tagText}>{links.shootDayById.get(m.shoot_day_id)?.label.split(' · ')[0]}</span>}
              {m.camera && <span className={s.hint}>{m.camera}</span>}
              {m.size && <span className={s.tagText}>{m.size} GB</span>}
              {m.destination && <span className={s.hint}>{m.destination}</span>}
              <SteppedDisc compact label={`Status of ${m.card ?? m.destination ?? 'card'}`} value={m.status} disabled={!canWrite}
                options={STATUSES.map((st) => ({ value: st, label: st }))} onChange={(st) => updateStatus(m.id, st)} />
              {canWrite && (
              <Button variant="quiet" size="sm" onClick={() => remove(m.id)} title="Delete">
                <Trash2 size={12} />
              </Button>
              )}
            </div>
            {m.checksum && <p className={s.hint} style={{ marginTop: 4, fontSize: 11, fontFamily: 'monospace' }}>{m.checksum}</p>}
          </li>
        ))}
      </ul>
      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}
    </div>
  );
}
