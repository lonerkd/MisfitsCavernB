'use client';

import React, { useMemo, useState } from 'react';
import EmptyState from '@/components/ui/EmptyState';
import { AlertTriangle, Plus, Shield, Trash2 } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { LinkField, SceneLinkField, useLinkTargets, useRecordTargets, type LinkTargets } from './RecordLinks';
import { linkedName, sceneChip } from '@/lib/studio/record-links';
import { SafetyFromScript } from './SafetyFromScript';
import { useStudio } from '../StudioContext';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';

type Severity = 'low' | 'medium' | 'high';
type ItemStatus = 'identified' | 'mitigated' | 'resolved';

interface SafetyItem {
  id: string;
  hazard: string;
  location: string;
  location_id?: string | null;
  severity: Severity;
  mitigation: string;
  owner: string;
  person_id?: string | null;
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
function SafetyEditForm({ item, links, onSave, onCancel }: {
  item: SafetyItem;
  links: LinkTargets;
  onSave: (patch: Partial<SafetyItem>) => void;
  onCancel: () => void;
}) {
  const [severity, setSeverity] = useState<Severity>(item.severity);
  const [status, setStatus] = useState<ItemStatus>(item.status);
  const [place, setPlace] = useState({ id: item.location_id ?? null, text: linkedName(item.location_id, item.location, links.placeById) });
  const [owner, setOwner] = useState({ id: item.person_id ?? null, text: linkedName(item.person_id, item.owner, links.personById) });
  return (
    <form className={s.stack} style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); onSave({ hazard: String(fd.get('hazard') ?? ''), location: place.text, location_id: place.id, severity, mitigation: String(fd.get('mitigation') ?? ''), owner: owner.text, person_id: owner.id, status }); }}>
      <Input name="hazard" size="sm" defaultValue={item.hazard} aria-label="Hazard" />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 8, alignItems: 'end' }}>
        <LinkField label="Location" options={links.places} id={place.id} text={place.text} placeholder="Where" otherLabel="A place not in Locations yet…" onChange={setPlace} />
        <span className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Severity</span>
          <SteppedDisc compact label={`Severity of ${item.hazard}`} value={severity}
            options={(['low', 'medium', 'high'] as Severity[]).map((sv) => ({ value: sv, label: SEV_LABEL[sv] }))}
            onChange={setSeverity} /></span>
        <LinkField label="Owner" options={links.people} id={owner.id} text={owner.text} placeholder="Who's responsible" otherLabel="Someone not on the crew…" onChange={setOwner} />
        <span className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Status</span>
          <SteppedDisc compact label={`Status of ${item.hazard}`} value={status}
            options={(['identified', 'mitigated', 'resolved'] as ItemStatus[]).map((st) => ({ value: st, label: STATUS_LABEL[st] }))}
            onChange={setStatus} /></span>
      </div>
      <Textarea name="mitigation"  rows={2} defaultValue={item.mitigation} placeholder="Mitigation" aria-label="Mitigation" />
      <div className={s.row} style={{ gap: 8 }}>
        <Button type="submit" variant="primary" size="sm">Save</Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}

export function SafetyView() {
  const { scenes } = useStudio();
  const t = useRecordTargets();
  const links = useLinkTargets();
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
    setDraft({ hazard: '', location: '', location_id: null, severity: 'medium', mitigation: '', owner: '', person_id: null, status: 'identified' });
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
        action={canWrite ? <Button type="button" variant="primary" size="sm" onClick={() => setAdding(true)}><Plus size={12} /> Add a hazard</Button> : undefined}
      />
    );
  }

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<Shield size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.safety} title="Safety & risk" purpose="Hazards, who is responsible, and whether each is resolved." summary={<>{counts.resolved} of {counts.total} resolved{counts.high > 0 ? ` · ${counts.high} high-risk open` : ''}</>} actions={<>{!adding && canWrite && <Button type="button" variant="quiet" size="sm" onClick={() => setAdding(true)}><Plus size={12} /> Add hazard</Button>}</>} />

      {canWrite && <SafetyFromScript items={items} save={save} />}

      {adding && canWrite && (
        <form className={s.panel} style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }} onSubmit={addItem}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 }}>
            <label className={s.stack} style={{ gap: 4, gridColumn: '1 / -1' }}>
              <span className={s.hint}>Hazard</span>
              <Input size="sm" autoFocus placeholder="e.g. Stunt fall, pyrotechnics, working at height" value={draft.hazard} onChange={(e) => setDraft({ ...draft, hazard: e.target.value })} />
            </label>
            <LinkField label="Location" options={links.places} id={draft.location_id} text={draft.location} placeholder="Where" otherLabel="A place not in Locations yet…"
              onChange={(n) => setDraft({ ...draft, location_id: n.id, location: n.text })} />
            <SceneLinkField scenes={t.scenes} loading={t.scenesLoading} failed={t.scenesFailed} onRetry={t.reloadScenes} sceneById={t.sceneById} ids={draft.scene_ids ?? []} text={draft.scene ?? ''} onChange={(n) => setDraft({ ...draft, scene: n.text, scene_ids: n.ids })} placeholder="12" />
            <span className={s.stack} style={{ gap: 4 }}>
              <span className={s.hint}>Severity</span>
              <SteppedDisc compact label="Severity" value={draft.severity}
                options={(['low', 'medium', 'high'] as Severity[]).map((sv) => ({ value: sv, label: SEV_LABEL[sv] }))}
                onChange={(sv) => setDraft({ ...draft, severity: sv })} />
            </span>
            <LinkField label="Owner" options={links.people} id={draft.person_id} text={draft.owner} placeholder="Who's responsible" otherLabel="Someone not on the crew…"
              onChange={(n) => setDraft({ ...draft, person_id: n.id, owner: n.text })} />
          </div>
          <label className={s.stack} style={{ gap: 4 }}>
            <span className={s.hint}>Mitigation</span>
            <Textarea  rows={2} placeholder="What's being done about it" value={draft.mitigation} onChange={(e) => setDraft({ ...draft, mitigation: e.target.value })} />
          </label>
          <div className={s.row} style={{ gap: 8 }}>
            <Button type="submit" variant="primary" size="sm" disabled={!draft.hazard.trim()}>Add</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setAdding(false)}>Cancel</Button>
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
                <SafetyEditForm item={item} links={links} onSave={(patch) => void updateItem(item.id, patch)} onCancel={() => setEditing(null)} />
              ) : (
                <>
                  <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                    <AlertTriangle size={14} style={{ color: SEV_COLOR[item.severity] }} />
                    <span style={{ fontSize: 13, fontWeight: 500, flex: 1 }}>{item.hazard}</span>
                    <span style={{ color: SEV_COLOR[item.severity], fontSize: 12, fontWeight: 600 }}>{SEV_LABEL[item.severity]}</span>
                    <span style={{ color: STATUS_COLOR[item.status], fontSize: 12, fontWeight: 600 }}>{STATUS_LABEL[item.status]}</span>
                    {canWrite && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setEditing(item.id)}>Edit</Button>
                    )}
                    {canWrite && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => void removeItem(item.id)} aria-label="Remove"><Trash2 size={12} /></Button>
                    )}
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 4, fontSize: 12 }}>
                    {sceneChip(item, t.sceneById) && <span className={s.hint}>Scene: {sceneChip(item, t.sceneById)}</span>}
                    {linkedName(item.location_id, item.location, links.placeById) && <span className={s.hint}>Location: {linkedName(item.location_id, item.location, links.placeById)}</span>}
                    {linkedName(item.person_id, item.owner, links.personById) && <span className={s.hint}>Owner: {linkedName(item.person_id, item.owner, links.personById)}</span>}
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
        Safety items are stored with the project. For formal risk assessments, attach the document in Paperwork.
      </p>
    </div>
  );
}
