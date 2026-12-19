'use client';

import React, { useMemo, useState } from 'react';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { ToolHeader } from '../ToolHeader';
import { SITE_CHECKS, ScoutsFromLocations, type ScoutEntry } from './ScoutsFromLocations';
import { Input } from '@/components/ui/Input';
import s from '../studio.module.css';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { FilterBar } from '@/components/ui/FilterBar';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';

const STATUSES: ScoutEntry['status'][] = ['scouted', 'approved', 'rejected'];

export function ScoutView() {
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('scouts');
  const [draft, setDraft] = useState<Omit<ScoutEntry, 'id'>>({
    locationName: '',
    date: new Date().toISOString().slice(0, 10),
    scout: '',
    photos: '',
    notes: '',
    status: 'scouted',
  });
  const [filter, setFilter] = useState<'all' | ScoutEntry['status']>('all');

  const filtered = useMemo(() => (filter === 'all' ? shown : shown.filter((i) => i.status === filter)), [shown, filter]);

  const add = async () => {
    if (!draft.locationName.trim()) return;
    if (!(await save([...items, { ...draft, id: `sc-${Date.now()}` }]))) return;
    setDraft({ locationName: '', date: new Date().toISOString().slice(0, 10), scout: '', photos: '', notes: '', status: 'scouted', parking: '', power: '', noise: '', light: '', permits: '' });
  };

  const updateStatus = async (id: string, status: ScoutEntry['status']) => {
    await save(items.map((i) => (i.id === id ? { ...i, status } : i)));
  };

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<MapPin size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.scout} title="Location scouts" purpose="Location scouts: who saw what and what they found." summary={<>{items.length} scouted · {items.filter((i) => i.status === 'approved').length} approved</>} actions={<FilterBar label="Filter by status" groups={[{ name: 'Status', value: filter, onChange: setFilter, options: (['all', ...STATUSES] as const).map((st) => ({ value: st, label: st === 'all' ? 'All' : st, count: st === 'all' ? shown.length : shown.filter((i) => i.status === st).length })) }]} />} />

      {canWrite && <ScoutsFromLocations items={items} save={save} />}

      {canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label className={s.field} style={{ flex: '1 1 160px' }}>
            <span className={s.label}>Location</span>
            <input className={s.input} value={draft.locationName} onChange={(e) => setDraft({ ...draft, locationName: e.target.value })} placeholder="Warehouse, park…" />
          </label>
          <label className={s.field} style={{ flex: '0 0 120px' }}>
            <span className={s.label}>Date</span>
            <input type="date" className={s.input} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
          </label>
          <label className={s.field} style={{ flex: '0 0 140px' }}>
            <span className={s.label}>Scout</span>
            <input className={s.input} value={draft.scout} onChange={(e) => setDraft({ ...draft, scout: e.target.value })} placeholder="Name" />
          </label>
          <label className={s.field} style={{ flex: '1 1 200px' }}>
            <span className={s.label}>Photos (URLs)</span>
            <input className={s.input} value={draft.photos} onChange={(e) => setDraft({ ...draft, photos: e.target.value })} placeholder="comma-separated" />
          </label>
          <button className={s.btnPrimary} onClick={add} disabled={!draft.locationName.trim()}>
            <Plus size={12} /> Log
          </button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, marginTop: 8 }}>
          {SITE_CHECKS.map((c) => (
            <Input key={c.key} size="sm" aria-label={c.label} placeholder={`${c.label}: ${c.hint}`} maxLength={300}
              value={draft[c.key] ?? ''} onChange={(e) => setDraft({ ...draft, [c.key]: e.target.value })} />
          ))}
        </div>
        <label className={s.field} style={{ marginTop: 8 }}>
          <span className={s.label}>Notes</span>
          <textarea className={s.textarea} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} rows={2} />
        </label>
      </div>
      ) : <ReadOnlyNote reason={readOnlyReason} />}

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {filtered.map((sc) => (
          <li key={sc.id} className={s.panel} style={{ padding: 12 }}>
            <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, flex: 1, minWidth: 0 }}>{sc.locationName}</span>
              <span className={s.hint}>{sc.date}</span>
              {sc.scout && <span className={s.hint}>{sc.scout}</span>}
              <SteppedDisc compact label={`Status of ${sc.locationName}`} value={sc.status} disabled={!canWrite}
                options={STATUSES.map((st) => ({ value: st, label: st }))} onChange={(st) => updateStatus(sc.id, st)} />
              {canWrite && (
              <button className={s.btn} onClick={() => remove(sc.id)} title="Delete">
                <Trash2 size={12} />
              </button>
              )}
            </div>
            {sc.photos && <p className={s.hint} style={{ marginTop: 4, fontSize: 11 }}>{sc.photos}</p>}
            {SITE_CHECKS.some((c) => sc[c.key]?.trim()) && (
              <dl style={{ margin: '4px 0 0', display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '2px 10px' }}>
                {SITE_CHECKS.filter((c) => sc[c.key]?.trim()).map((c) => (
                  <React.Fragment key={c.key}><dt className={s.hint} style={{ fontWeight: 600 }}>{c.label}</dt><dd className={s.hint} style={{ margin: 0 }}>{sc[c.key]}</dd></React.Fragment>
                ))}
              </dl>
            )}
            {sc.notes && <p className={s.hint} style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{sc.notes}</p>}
          </li>
        ))}
      </ul>
      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}
    </div>
  );
}
