'use client';

import React, { useId, useMemo, useState } from 'react';
import { MessageCircle, Plus, Trash2 } from 'lucide-react';
import { useProjectCrew } from './useProjectCrew';
import { ErrorBar } from '../ui';
import { daysWaiting, localIsoDate } from '@/lib/studio/comms-wait';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { useStudio } from '../StudioContext';
import { ToolHeader } from '../ToolHeader';
import { useLinkTargets } from './RecordLinks';
import { linkedName, matchOption } from '@/lib/studio/record-links';
import s from '../studio.module.css';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { FilterBar } from '@/components/ui/FilterBar';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';

type CommEntry = { person_id?: string | null; vendor_id?: string | null; id: string; date: string; to: string; channel: 'call' | 'email' | 'text' | 'in-person'; subject: string; notes: string; status: 'sent' | 'replied' | 'pending' };

const CHANNELS: CommEntry['channel'][] = ['call', 'email', 'text', 'in-person'];
const STATUSES: CommEntry['status'][] = ['pending', 'sent', 'replied'];

export function CommsView() {
  const { project } = useStudio();
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('comms');
  const [draft, setDraft] = useState<Omit<CommEntry, 'id'>>({
    date: new Date().toISOString().slice(0, 10),
    to: '',
    channel: 'email',
    subject: '',
    notes: '',
    status: 'pending',
  });
  const [filter, setFilter] = useState<'all' | CommEntry['status']>('all');
  const namesListId = useId();
  // A name that is exactly one person or vendor of the project links the record to them (3.79), so they can count it.
  const targets = useLinkTargets({ money: true });
  const person = matchOption(draft.to, targets.people);
  const vendor = person ? null : matchOption(draft.to, targets.vendors);

  // Crew usernames on this project, so a "to" names a real person. A failed read says so and leaves the field free-text.
  const crew = useProjectCrew(project.id);
  const names = Array.from(new Set(crew.rows.map((r) => r.username?.trim()).filter((n): n is string => Boolean(n))));

  const filtered = useMemo(
    () => (filter === 'all' ? shown : shown.filter((i) => i.status === filter)),
    [shown, filter],
  );

  const today = localIsoDate();

  const add = async () => {
    if (!draft.to.trim() || !draft.subject.trim()) return;
    const entry = { ...draft, id: `c-${Date.now()}`, person_id: person?.id ?? null, vendor_id: vendor?.id ?? null };
    if (!(await save([...items, entry]))) return;
    setDraft({ date: new Date().toISOString().slice(0, 10), to: '', channel: 'email', subject: '', notes: '', status: 'pending' });
  };

  const updateStatus = async (id: string, status: CommEntry['status']) => {
    await save(items.map((i) => (i.id === id ? { ...i, status } : i)));
  };

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<MessageCircle size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.comms} title="Communications" purpose="Communications logged with cast, crew and vendors." summary={<>{items.length} logged · {items.filter((i) => i.status === 'pending').length} pending</>} actions={<FilterBar label="Filter by status" groups={[{ name: 'Status', value: filter, onChange: setFilter, options: (['all', ...STATUSES] as const).map((st) => ({ value: st, label: st === 'all' ? 'All' : st, count: st === 'all' ? shown.length : shown.filter((i) => i.status === st).length })) }]} />} />

      {crew.failed && <ErrorBar message="Could not read the project’s crew, so there are no name suggestions." onRetry={crew.reload} />}

      {canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label className={s.field} style={{ flex: '0 0 120px' }}>
            <span className={s.label}>Date</span>
            <Input type="date" size="sm" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
          </label>
          <label className={s.field} style={{ flex: '1 1 160px' }}>
            <span className={s.label}>To</span>
            <Input size="sm" list={namesListId} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} placeholder="Crew member" />
            <datalist id={namesListId}>
              {names.map((n) => <option key={n} value={n} />)}
            </datalist>
            {(person ?? vendor) && <span className={s.hint} role="status">Linked to {(person ?? vendor)!.label}</span>}
          </label>
          <label className={s.field} style={{ flex: '0 0 110px' }}>
            <span className={s.label}>Channel</span>
            <Select size="sm" value={draft.channel} onChange={(e) => setDraft({ ...draft, channel: e.target.value as CommEntry['channel'] })}>
              {CHANNELS.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </label>
          <label className={s.field} style={{ flex: '1 1 200px' }}>
            <span className={s.label}>Subject</span>
            <Input size="sm" value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} placeholder="What was communicated" />
          </label>
          <Button variant="primary" size="sm" onClick={add} disabled={!draft.to.trim() || !draft.subject.trim()}>
            <Plus size={12} /> Log
          </Button>
        </div>
        <label className={s.field} style={{ marginTop: 8 }}>
          <span className={s.label}>Notes</span>
          <Textarea  value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} rows={2} />
        </label>
      </div>
      ) : <ReadOnlyNote reason={readOnlyReason} />}

      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {filtered.map((c) => {
          const waited = daysWaiting(c, today);
          return (
            <li key={c.id} className={s.panel} style={{ padding: 12 }}>
              <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <span className={s.hint} style={{ fontSize: 11 }}>{c.date}</span>
                <span style={{ fontWeight: 600 }}>{linkedName(c.person_id, linkedName(c.vendor_id, c.to, targets.vendorById), targets.personById)}</span>
                <span className={s.tagText}>{c.channel}</span>
                <span style={{ flex: 1, minWidth: 0 }}>{c.subject}</span>
                {waited !== null && (
                  <span style={{ color: 'var(--warn)', fontSize: 12, fontWeight: 600 }}>waiting {waited} days</span>
                )}
                <SteppedDisc compact label={`Status of ${c.subject}`} value={c.status} disabled={!canWrite}
                  options={STATUSES.map((st) => ({ value: st, label: st }))} onChange={(st) => updateStatus(c.id, st)} />
                {canWrite && (
                <Button variant="quiet" size="sm" onClick={() => remove(c.id)} title="Delete">
                  <Trash2 size={12} />
                </Button>
                )}
              </div>
              {c.notes && <p className={s.hint} style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{c.notes}</p>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
