'use client';

import React, { useState } from 'react';
import { ShieldAlert, Plus, Trash2 } from 'lucide-react';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { NeedsCapability } from '@/components/roles/NeedsCapability';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { useStudio } from '../StudioContext';
import EmptyState from '@/components/ui/EmptyState';
import { ToolHeader } from '../ToolHeader';
import { ClaimsFromWraps } from './ClaimsFromWraps';
import { useShootDays } from '@/lib/studio';
import { shootDayOn } from '@/lib/studio/record-links';
import s from '../studio.module.css';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';

type Entry = { id: string; incident: string; date: string; policy: string; amount: string; status: 'filed' | 'in review' | 'paid' | 'denied'; notes: string };
const STATUSES: Entry['status'][] = ['filed', 'in review', 'paid', 'denied'];
const EMPTY: Omit<Entry, 'id'> = { incident: '', date: '', policy: '', amount: '', status: 'filed', notes: '' };

/** Insurance claims: what happened, when, under which policy, for how much, and where the claim stands. */
export function ClaimsView() {
  const { project } = useStudio();
  const caps = useMyCapabilities(project.id);
  const seesMoney = caps.can('budget.read');
  const runsMoney = caps.can('budget.write');
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('claims');
  const [draft, setDraft] = useState<Omit<Entry, 'id'>>(EMPTY);
  // A date that is exactly one shoot day's date links the claim to that day (3.79).
  const days = useShootDays(project.id);

  const add = async () => {
    if (!draft.incident.trim()) return;
    if (!(await save([...items, { ...draft, id: `cl-${Date.now()}`, shoot_day_id: shootDayOn(draft.date, days.rows) }]))) return;
    setDraft(EMPTY);
  };
  const setStatus = async (id: string, status: Entry['status']) => { await save(items.map((i) => (i.id === id ? { ...i, status } : i))); };

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<ShieldAlert size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.claims} title="Insurance claims" purpose="Insurance claims: what happened, the amount and where it stands." summary={<>{items.length} claims · {items.filter((i) => i.status === 'filed' || i.status === 'in review').length} open</>} />
      {!caps.loading && !seesMoney && (
        <NeedsCapability className={s.hint} projectId={project.id} capability="budget.read" lead="Insurance claims are held by the people who run the money." />
      )}
      {seesMoney && !runsMoney && (
        <NeedsCapability className={s.hint} projectId={project.id} capability="budget.write" lead="You can read these. Adding and changing them is for the people who run the money." />
      )}
      {runsMoney && canWrite && (
      <ClaimsFromWraps items={items} save={save} />
      )}
      {runsMoney && (canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label className={s.field} style={{ flex: '1 1 200px' }}>
            <span className={s.label}>Incident</span>
            <Input size="sm" value={draft.incident} onChange={(e) => setDraft({ ...draft, incident: e.target.value })} placeholder="Camera dropped on location" />
          </label>
          <label className={s.field} style={{ flex: '0 0 140px' }}>
            <span className={s.label}>Date</span>
            <Input size="sm" type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
          </label>
          <label className={s.field} style={{ flex: '1 1 130px' }}>
            <span className={s.label}>Policy</span>
            <Input size="sm" value={draft.policy} onChange={(e) => setDraft({ ...draft, policy: e.target.value })} placeholder="Equipment" />
          </label>
          <label className={s.field} style={{ flex: '0 0 110px' }}>
            <span className={s.label}>Amount</span>
            <Input size="sm" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} placeholder="2400" />
          </label>
          <Button variant="primary" size="sm" onClick={add} disabled={!draft.incident.trim()}><Plus size={12} /> Log claim</Button>
        </div>
        <label className={s.field} style={{ marginTop: 8 }}>
          <span className={s.label}>Notes</span>
          <Textarea  value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} rows={2} />
        </label>
      </div>
      ) : <ReadOnlyNote reason={readOnlyReason} />)}
      {items.length === 0 && <EmptyState icon={null} title="No insurance claims" subtitle="Log an incident with what happened and the amount to follow it to a close." />}
      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {shown.map((m) => (
          <li key={m.id} className={s.panel} style={{ padding: 12 }}>
            <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, flex: 1, minWidth: 0 }}>{m.incident}</span>
              {m.date && <span className={s.hint}>{m.date}</span>}
              {m.policy && <span className={s.hint}>{m.policy}</span>}
              {m.amount && <span className={s.tagText}>{m.amount}</span>}
              <SteppedDisc compact label={`Status of ${m.incident}`} value={m.status} disabled={!runsMoney || !canWrite}
                options={STATUSES.map((st) => ({ value: st, label: st }))} onChange={(st) => void setStatus(m.id, st)} />
              {runsMoney && canWrite && <Button variant="quiet" size="sm" onClick={() => remove(m.id)} title="Delete"><Trash2 size={12} /></Button>}
            </div>
            {m.notes && <p className={s.hint} style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{m.notes}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
