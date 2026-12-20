'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { LinkField, useLinkTargets } from './RecordLinks';
import { linkedName } from '@/lib/studio/record-links';
import { ToolHeader } from '../ToolHeader';
import { RiskFromScript } from './RiskFromScript';
import s from '../studio.module.css';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { FilterBar } from '@/components/ui/FilterBar';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';

type RiskEntry = { id: string; risk: string; category: string; probability: 'low' | 'medium' | 'high'; impact: 'low' | 'medium' | 'high'; mitigation: string; owner: string; person_id?: string | null; status: 'open' | 'mitigated' | 'closed'; scene_ids?: string[]; scene?: string };

type Level = 'low' | 'medium' | 'high';
const LEVELS: Level[] = ['low', 'medium', 'high'];
const STATUSES: RiskEntry['status'][] = ['open', 'mitigated', 'closed'];

export function RiskRegisterView() {
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('risks');
  const links = useLinkTargets();
  const [draft, setDraft] = useState<Omit<RiskEntry, 'id'>>({
    risk: '',
    category: 'schedule',
    probability: 'medium',
    impact: 'medium',
    mitigation: '',
    owner: '',
    status: 'open',
  });
  const [filter, setFilter] = useState<'all' | RiskEntry['status']>('all');

  const filtered = useMemo(() => (filter === 'all' ? shown : shown.filter((i) => i.status === filter)), [shown, filter]);

  const add = async () => {
    if (!draft.risk.trim()) return;
    if (!(await save([...items, { ...draft, id: `r-${Date.now()}` }]))) return;
    setDraft({ risk: '', category: 'schedule', probability: 'medium', impact: 'medium', mitigation: '', owner: '', status: 'open' });
  };

  const updateStatus = async (id: string, status: RiskEntry['status']) => {
    await save(items.map((i) => (i.id === id ? { ...i, status } : i)));
  };

  const scoreColor = (p: Level, i: Level) => {
    const v = LEVELS.indexOf(p) + LEVELS.indexOf(i);
    if (v >= 4) return 'var(--danger)';
    if (v >= 2) return 'var(--warn)';
    return 'var(--ok)';
  };

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<AlertTriangle size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.risk} title="Risk register" purpose="Risks to the production, their likelihood and what is done about them." summary={<>{items.length} risks · {items.filter((i) => i.status === 'open').length} open</>} actions={<FilterBar label="Filter by status" groups={[{ name: 'Status', value: filter, onChange: setFilter, options: (['all', ...STATUSES] as const).map((st) => ({ value: st, label: st === 'all' ? 'All' : st, count: st === 'all' ? shown.length : shown.filter((i) => i.status === st).length })) }]} />} />

      {canWrite && <RiskFromScript items={items} save={save} />}

      {canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label className={s.field} style={{ flex: '1 1 200px' }}>
            <span className={s.label}>Risk</span>
            <Input size="sm" value={draft.risk} onChange={(e) => setDraft({ ...draft, risk: e.target.value })} placeholder="What could go wrong" />
          </label>
          <label className={s.field} style={{ flex: '0 0 110px' }}>
            <span className={s.label}>Category</span>
            <Input size="sm" value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} placeholder="schedule" />
          </label>
          <span className={s.field} style={{ flex: '0 0 110px' }}>
            <span className={s.label}>Probability</span>
            <SteppedDisc compact label="Probability" value={draft.probability}
              options={LEVELS.map((l) => ({ value: l, label: l }))}
              onChange={(l) => setDraft({ ...draft, probability: l })} />
          </span>
          <span className={s.field} style={{ flex: '0 0 110px' }}>
            <span className={s.label}>Impact</span>
            <SteppedDisc compact label="Impact" value={draft.impact}
              options={LEVELS.map((l) => ({ value: l, label: l }))}
              onChange={(l) => setDraft({ ...draft, impact: l })} />
          </span>
          <LinkField label="Owner" options={links.people} id={draft.person_id} text={draft.owner} placeholder="Name" otherLabel="Someone not on the crew…" flex="0 0 160px"
            onChange={(n) => setDraft({ ...draft, person_id: n.id, owner: n.text })} />
          <Button variant="primary" size="sm" onClick={add} disabled={!draft.risk.trim()}>
            <Plus size={12} /> Add
          </Button>
        </div>
        <label className={s.field} style={{ marginTop: 8 }}>
          <span className={s.label}>Mitigation</span>
          <Textarea  value={draft.mitigation} onChange={(e) => setDraft({ ...draft, mitigation: e.target.value })} rows={2} />
        </label>
      </div>
      ) : <ReadOnlyNote reason={readOnlyReason} />}

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {filtered.map((r) => (
          <li key={r.id} className={s.panel} style={{ padding: 12, borderLeft: `4px solid ${scoreColor(r.probability, r.impact)}` }}>
            <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, flex: 1, minWidth: 0 }}>{r.risk}</span>
              <span className={s.tagText}>{r.category}</span>
              <span className={s.hint}>P:{r.probability} I:{r.impact}</span>
              {linkedName(r.person_id, r.owner, links.personById) && <span className={s.hint}>{linkedName(r.person_id, r.owner, links.personById)}</span>}
              <SteppedDisc compact label={`Status of ${r.risk}`} value={r.status} disabled={!canWrite}
                options={STATUSES.map((st) => ({ value: st, label: st }))} onChange={(st) => updateStatus(r.id, st)} />
              {canWrite && (
              <Button variant="quiet" size="sm" onClick={() => remove(r.id)} title="Delete">
                <Trash2 size={12} />
              </Button>
              )}
            </div>
            {r.mitigation && <p className={s.hint} style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}><b>Mitigation:</b> {r.mitigation}</p>}
          </li>
        ))}
      </ul>
      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}
    </div>
  );
}
