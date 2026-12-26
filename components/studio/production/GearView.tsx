'use client';

import React, { useMemo, useState } from 'react';
import { Wrench, Plus, Trash2 } from 'lucide-react';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { GearFromReports } from './GearFromReports';
import { ToolHeader } from '../ToolHeader';
import { useLinkTargets } from './RecordLinks';
import { linkedName, matchOption } from '@/lib/studio/record-links';
import s from '../studio.module.css';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { FilterBar } from '@/components/ui/FilterBar';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { money } from '@/lib/studio';

type GearEntry = { id: string; item: string; category: string; owner: string; status: 'needed' | 'packed' | 'on-set' | 'returned'; cost?: number | null };

const STATUSES: GearEntry['status'][] = ['needed', 'packed', 'on-set', 'returned'];

export function GearView() {
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('gear');
  const [draft, setDraft] = useState<Omit<GearEntry, 'id'>>({ item: '', category: 'camera', owner: '', status: 'needed', cost: null });
  // An owner that is exactly one vendor or person of the project links the item to them (3.79).
  const targets = useLinkTargets({ money: true });
  const vendor = matchOption(draft.owner, targets.vendors);
  const person = vendor ? null : matchOption(draft.owner, targets.people);
  const [filter, setFilter] = useState<'all' | GearEntry['status']>('all');

  const filtered = useMemo(() => (filter === 'all' ? shown : shown.filter((i) => i.status === filter)), [shown, filter]);

  const add = async () => {
    if (!draft.item.trim()) return;
    if (!(await save([...items, { ...draft, id: `g-${Date.now()}`, vendor_id: vendor?.id ?? null, person_id: person?.id ?? null }]))) return;
    setDraft({ item: '', category: 'camera', owner: '', status: 'needed', cost: null });
  };

  const updateStatus = async (id: string, status: GearEntry['status']) => {
    await save(items.map((i) => (i.id === id ? { ...i, status } : i)));
  };

  const counts = STATUSES.reduce((acc, st) => ({ ...acc, [st]: items.filter((i) => i.status === st).length }), {} as Record<string, number>);

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<Wrench size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.gear} title="Equipment / gear" purpose="Equipment needed, booked and on set." summary={<>{items.length} items · {counts['needed']} needed · {counts['on-set']} on set</>} actions={<FilterBar label="Filter by status" groups={[{ name: 'Status', value: filter, onChange: setFilter, options: (['all', ...STATUSES] as const).map((st) => ({ value: st, label: st === 'all' ? 'All' : st, count: st === 'all' ? shown.length : shown.filter((i) => i.status === st).length })) }]} />} />

      {canWrite && <GearFromReports items={items} save={save} />}

      {canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label className={s.field} style={{ flex: '1 1 200px' }}>
            <span className={s.label}>Item</span>
            <Input size="sm" value={draft.item} onChange={(e) => setDraft({ ...draft, item: e.target.value })} placeholder="Camera body, light kit…" />
          </label>
          <label className={s.field} style={{ flex: '0 0 120px' }}>
            <span className={s.label}>Category</span>
            <Input size="sm" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} placeholder="camera" />
          </label>
          <label className={s.field} style={{ flex: '0 0 140px' }}>
            <span className={s.label}>Owner</span>
            <Input size="sm" value={draft.owner} onChange={(e) => setDraft({ ...draft, owner: e.target.value })} placeholder="Rental house" />
            {(vendor ?? person) && <span className={s.hint} role="status">Linked to {(vendor ?? person)!.label}</span>}
          </label>
          <label className={s.field} style={{ flex: '0 0 110px' }}>
            <span className={s.label}>Rental cost</span>
            <Input size="sm" type="number" min={0} step="0.01" inputMode="decimal" value={draft.cost ?? ''} onChange={(e) => setDraft({ ...draft, cost: e.target.value === '' ? null : Number(e.target.value) })} placeholder="0.00" />
          </label>
          <Button variant="primary" size="sm" onClick={add} disabled={!draft.item.trim()}>
            <Plus size={12} /> Add
          </Button>
        </div>
      </div>
      ) : <ReadOnlyNote reason={readOnlyReason} />}

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {filtered.map((g) => (
          <li key={g.id} className={s.panel} style={{ padding: 12 }}>
            <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, flex: 1, minWidth: 0 }}>{g.item}</span>
              <span className={s.tagText}>{g.category}</span>
              {g.cost ? <span className={s.hint}>{money(g.cost)}</span> : null}
              {g.owner && <span className={s.hint}>{linkedName(g.vendor_id, linkedName(g.person_id, g.owner, targets.personById), targets.vendorById)}</span>}
              <SteppedDisc compact label={`Status of ${g.item}`} value={g.status} disabled={!canWrite}
                options={STATUSES.map((st) => ({ value: st, label: st }))} onChange={(st) => updateStatus(g.id, st)} />
              {canWrite && (
              <Button variant="quiet" size="sm" onClick={() => remove(g.id)} title="Delete">
                <Trash2 size={12} />
              </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}
    </div>
  );
}
