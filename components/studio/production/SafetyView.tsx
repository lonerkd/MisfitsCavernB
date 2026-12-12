'use client';

import React, { useMemo, useState } from 'react';
import EmptyState from '@/components/ui/EmptyState';
import { AlertTriangle, Plus, Shield, Trash2 } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { SceneLinkField, useRecordTargets } from './RecordLinks';
import { sceneChip } from '@/lib/studio/record-links';
import { SafetyFromScript } from './SafetyFromScript';
import { cx } from '../ui';
import { useStudio } from '../StudioContext';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';

type Severity = 'low' | 'medium' | 'high';
type ItemStatus = 'identified' | 'mitigated' | 'resolved';

interface SafetyItem {
  id: string;
  hazard: string;
  location: string;
  severity: Severity;
  mitigation: string;
  owner: string;
  status: ItemStatus;
  scene_ids?: string[];
  scene?: string;
}

const SEV_LABEL: Record<Severity, string> = { low: 'Low', medium: 'Medium', high: 'High' };
const SEV_COLOR: Record<Severity, string> = { low: 'var(--ok)', medium: 'var(--warn)', high: 'var(--danger)' };
const STATUS_LABEL: Record<ItemStatus, string> = { identified: 'Identified', mitigated: 'Mitigated', resolved: 'Resolved' };
const STATUS_COLOR: Record<ItemStatus, string> = { identified: 'var(--danger)', mitigated: 'var(--warn)', resolved: 'var(--ok)' };

/** One hazard being edited: severity and status are ordered states, so they
    are stepped discs; the words stay fields, saved together on Save. */
function SafetyEditForm({ item, onSave, onCancel }: {
  item: SafetyItem;
  onSave: (patch: Partial<SafetyItem>) => void;
  onCancel: () => void;
}) {
  const [severity, setSeverity] = useState<Severity>(item.severity);
  const [status, setStatus] = useState<ItemStatus>(item.status);
  return (
    <form className={s.stack} style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); onSave({ hazard: String(fd.get('hazard') ?? ''), location: String(fd.get('location') ?? ''), severity, mitigation: String(fd.get('mitigation') ?? ''), owner: String(fd.get('owner') ?? ''), status }); }}>
      <input name="hazard" className={s.input} defaultValue={item.hazard} aria-label="Hazard" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, alignItems: 'end' }}>
        <input name="location" className={s.input} defaultValue={item.location} placeholder="Location" aria-label="Location" />
        <span className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Severity</span>
          <SteppedDisc compact label={`Severity of ${item.hazard}`} value={severity}
            options={(['low', 'medium', 'high'] as Severity[]).map((sv) => ({ value: sv, label: SEV_LABEL[sv] }))}
            onChange={setSeverity} /></span>
        <input name="owner" className={s.input} defaultValue={item.owner} placeholder="Owner" aria-label="Owner" />
        <span className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Status</span>
          <SteppedDisc compact label={`Status of ${item.hazard}`} value={status}
            options={(['identified', 'mitigated', 'resolved'] as ItemStatus[]).map((st) => ({ value: st, label: STATUS_LABEL[st] }))}
            onChange={setStatus} /></span>
      </div>
      <textarea name="mitigation" className={s.textarea} rows={2} defaultValue={item.mitigation} placeholder="Mitigation" aria-label="Mitigation" />
      <div className={s.row} style={{ gap: 8 }}>
        <button type="submit" className={s.btnPrimary}>Save</button>
        <button type="button" className={cx(s.btnGhost, s.small)} onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

export function SafetyView() {
  const { project, scenes } = useStudio();
  const t = useRecordTargets();
  const { items, shown, save, canWrite, readOnlyReason } = useSettingsList('safety');
  const { toast } = useToast();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Omit<SafetyItem, 'id'>>({ hazard: '', location: '', severity: 'medium', mitigation: '', owner: '', status: 'identified' });

  const saveItems = async (next: SafetyItem[]) => {
    if (await save(next)) toast('Safety plan saved', 'success');
  };

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.hazard.trim()) return;
    const item: SafetyItem = { ...draft, id: crypto.randomUUID() };
    await saveItems([...items, item]);
    setDraft({ hazard: '', location: '', severity: 'medium', mitigation: '', owner: '', status: 'identified' });
    setAdding(false);
  };

  const updateItem = async (id: string, patch: Partial<SafetyItem>) => {
    const next = items.map((it) => (it.id === id ? { ...it, ...patch } : it));
    await saveItems(next);
    setEditing(null);
  };

  const removeItem = async (id: string) => {
    await saveItems(items.filter((it) => it.id !== id));
  };

  const counts = useMemo(() => ({
    total: items.length,
    resolved: items.filter((i) => i.status === 'resolved').length,
    high: items.filter((i) => i.severity === 'high' && i.status !== 'resolved').length,
  }), [items]);

  const fromScript = scenes.rows.length > 0;
  if (items.length === 0 && !adding && !fromScript) {
    return (
      <EmptyState
        icon={<Shield size={26} />}
        title="No safety items yet"
        subtitle="Track hazards, mitigations and who owns them."
        action={canWrite ? <button type="button" className={s.btnPrimary} onClick={() => setAdding(true)}><Plus size={12} /> Add a hazard</button> : undefined}
      />
    );
  }

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<Shield size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.safety} title="Safety & risk" purpose="Hazards, who is responsible, and whether each is resolved." accent={project.accent_color} summary={<>{counts.resolved} of {counts.total} resolved{counts.high > 0 ? ` · ${counts.high} high-risk open` : ''}</>} actions={<>{!adding && canWrite && <button type="button" className={cx(s.btn, s.small)} onClick={() => setAdding(true)}><Plus size={11} /> Add hazard</button>}</>} />

      {canWrite && <SafetyFromScript items={items} save={save} />}

      {adding && canWrite && (
        <form className={s.panel} style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }} onSubmit={addItem}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
            <label className={s.stack} style={{ gap: 4, gridColumn: '1 / -1' }}>
              <span className={s.hint}>Hazard</span>
              <input className={s.input} autoFocus placeholder="e.g. Stunt fall, pyrotechnics, working at height" value={draft.hazard} onChange={(e) => setDraft({ ...draft, hazard: e.target.value })} />
            </label>
            <label className={s.stack} style={{ gap: 4 }}>
              <span className={s.hint}>Location</span>
              <input className={s.input} placeholder="Where" value={draft.location} onChange={(e) => setDraft({ ...draft, location: e.target.value })} />
            </label>
            <SceneLinkField scenes={t.scenes} sceneById={t.sceneById} ids={draft.scene_ids ?? []} text={draft.scene ?? ''} onChange={(n) => setDraft({ ...draft, scene: n.text, scene_ids: n.ids })} placeholder="12" />
            <span className={s.stack} style={{ gap: 4 }}>
              <span className={s.hint}>Severity</span>
              <SteppedDisc compact label="Severity" value={draft.severity}
                options={(['low', 'medium', 'high'] as Severity[]).map((sv) => ({ value: sv, label: SEV_LABEL[sv] }))}
                onChange={(sv) => setDraft({ ...draft, severity: sv })} />
            </span>
            <label className={s.stack} style={{ gap: 4 }}>
              <span className={s.hint}>Owner</span>
              <input className={s.input} placeholder="Who's responsible" value={draft.owner} onChange={(e) => setDraft({ ...draft, owner: e.target.value })} />
            </label>
          </div>
          <label className={s.stack} style={{ gap: 4 }}>
            <span className={s.hint}>Mitigation</span>
            <textarea className={s.textarea} rows={2} placeholder="What's being done about it" value={draft.mitigation} onChange={(e) => setDraft({ ...draft, mitigation: e.target.value })} />
          </label>
          <div className={s.row} style={{ gap: 8 }}>
            <button type="submit" className={s.btnPrimary} disabled={!draft.hazard.trim()}>Add</button>
            <button type="button" className={cx(s.btnGhost, s.small)} onClick={() => setAdding(false)}>Cancel</button>
          </div>
        </form>
      )}
      {!canWrite && <ReadOnlyNote reason={readOnlyReason} />}

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {shown.map((item) => {
          const isEditing = editing === item.id;
          return (
            <li key={item.id} className={s.panel} style={{ padding: 12, borderLeft: '3px solid ' + SEV_COLOR[item.severity] }}>
              {isEditing ? (
                <SafetyEditForm item={item} onSave={(patch) => void updateItem(item.id, patch)} onCancel={() => setEditing(null)} />
              ) : (
                <>
                  <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                    <AlertTriangle size={14} style={{ color: SEV_COLOR[item.severity] }} />
                    <span style={{ fontSize: 13, fontWeight: 500, flex: 1 }}>{item.hazard}</span>
                    <span style={{ color: SEV_COLOR[item.severity], fontSize: 12, fontWeight: 600 }}>{SEV_LABEL[item.severity]}</span>
                    <span style={{ color: STATUS_COLOR[item.status], fontSize: 12, fontWeight: 600 }}>{STATUS_LABEL[item.status]}</span>
                    {canWrite && (
                    <button type="button" className={cx(s.btnGhost, s.small)} onClick={() => setEditing(item.id)}>Edit</button>
                    )}
                    {canWrite && (
                    <button type="button" className={cx(s.btnGhost, s.small)} onClick={() => void removeItem(item.id)} aria-label="Remove"><Trash2 size={11} /></button>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 4, fontSize: 12 }}>
                    {sceneChip(item, t.sceneById) && <span className={s.hint}>Scene: {sceneChip(item, t.sceneById)}</span>}
                    {item.location && <span className={s.hint}>Location: {item.location}</span>}
                    {item.owner && <span className={s.hint}>Owner: {item.owner}</span>}
                    {item.mitigation && <span className={s.hint}>Mitigation: {item.mitigation}</span>}
                  </div>
                </>
              )}
            </li>
          );
        })}
</ul>
      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}

      <p className={s.hint} style={{ fontSize: 11 }}>
        Safety items are stored with the project. For formal risk assessments, attach the document in Production › Paperwork.
      </p>
    </div>
  );
}
