'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { useStudio } from '../StudioContext';
import { ToolHeader } from '../ToolHeader';
import { RiskFromScript } from './RiskFromScript';
import s from '../studio.module.css';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';

type RiskEntry = { id: string; risk: string; category: string; probability: 'low' | 'medium' | 'high'; impact: 'low' | 'medium' | 'high'; mitigation: string; owner: string; status: 'open' | 'mitigated' | 'closed'; scene_ids?: string[]; scene?: string };

type Level = 'low' | 'medium' | 'high';
const LEVELS: Level[] = ['low', 'medium', 'high'];
const STATUSES: RiskEntry['status'][] = ['open', 'mitigated', 'closed'];

export function RiskRegisterView() {
  const { project } = useStudio();
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('risks');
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
      <ToolHeader icon={<AlertTriangle size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.risk} title="Risk register" purpose="Risks to the production, their likelihood and what is done about them." accent={project.accent_color} summary={<>{items.length} risks · {items.filter((i) => i.status === 'open').length} open</>} actions={<><div className={s.row} style={{ gap: 6 }}>
          {(['all', ...STATUSES] as const).map((st) => (
            <button key={st} className={s.btn} onClick={() => setFilter(st)} style={filter === st ? { background: 'var(--accent)', color: 'var(--on-accent)' } : {}}>
              {st}
            </button>
          ))}
        </div></>} />

      {canWrite && <RiskFromScript items={items} save={save} />}

      {canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <label className={s.field} style={{ flex: '1 1 200px' }}>
            <span className={s.label}>Risk</span>
            <input className={s.input} value={draft.risk} onChange={(e) => setDraft({ ...draft, risk: e.target.value })} placeholder="What could go wrong" />
          </label>
          <label className={s.field} style={{ flex: '0 0 110px' }}>
            <span className={s.label}>Category</span>
            <input className={s.input} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} placeholder="schedule" />
          </label>
          <label className={s.field} style={{ flex: '0 0 100px' }}>
            <span className={s.label}>Probability</span>
            <select className={s.input} value={draft.probability} onChange={(e) => setDraft({ ...draft, probability: e.target.value as RiskEntry['probability'] })}>
              {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </label>
          <label className={s.field} style={{ flex: '0 0 90px' }}>
            <span className={s.label}>Impact</span>
            <select className={s.input} value={draft.impact} onChange={(e) => setDraft({ ...draft, impact: e.target.value as RiskEntry['impact'] })}>
              {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </label>
          <label className={s.field} style={{ flex: '0 0 130px' }}>
            <span className={s.label}>Owner</span>
            <input className={s.input} value={draft.owner} onChange={(e) => setDraft({ ...draft, owner: e.target.value })} placeholder="Name" />
          </label>
          <button className={s.btnPrimary} onClick={add} disabled={!draft.risk.trim()}>
            <Plus size={12} /> Add
          </button>
        </div>
        <label className={s.field} style={{ marginTop: 8 }}>
          <span className={s.label}>Mitigation</span>
          <textarea className={s.textarea} value={draft.mitigation} onChange={(e) => setDraft({ ...draft, mitigation: e.target.value })} rows={2} />
        </label>
      </div>
      ) : <ReadOnlyNote reason={readOnlyReason} />}

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {filtered.map((r) => (
          <li key={r.id} className={s.panel} style={{ padding: 12, borderLeft: `4px solid ${scoreColor(r.probability, r.impact)}` }}>
            <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, flex: 1, minWidth: 0 }}>{r.risk}</span>
              <span className={s.chip}>{r.category}</span>
              <span className={s.hint}>P:{r.probability} I:{r.impact}</span>
              {r.owner && <span className={s.hint}>{r.owner}</span>}
              <select
                className={s.input}
                style={{ width: 100, fontSize: 12 }}
                disabled={!canWrite}
                value={r.status}
                onChange={(e) => updateStatus(r.id, e.target.value as RiskEntry['status'])}
              >
                {STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
              {canWrite && (
              <button className={s.btn} onClick={() => remove(r.id)} title="Delete">
                <Trash2 size={12} />
              </button>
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
