'use client';

import React, { useState } from 'react';
import { Send, Plus, Trash2 } from 'lucide-react';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { LinkField, SceneLinkField, useLinkTargets, useRecordTargets } from './RecordLinks';
import { linkedName } from '@/lib/studio/record-links';
import { sceneChip } from '@/lib/studio/record-links';
import EmptyState from '@/components/ui/EmptyState';
import { ToolHeader } from '../ToolHeader';
import { EditorPackagePanel } from './EditorPackagePanel';
import s from '../studio.module.css';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/components/ui/Toast';
import { useLoad } from '@/lib/hooks/useLoad';
import { useStudio } from '../StudioContext';
import { useCanShape } from '@/lib/brief';
import { acknowledgeChange, listChangeAcksForNotes, type ChangeAck } from '@/lib/supabase/change-acks';
import { packageAckId, packageReceipts, type PackageSummary } from '@/lib/studio/editor-package';

export type Entry = { id: string; scene_ids?: string[]; scene: string; item: string; version: string; recipient: string; person_id?: string | null; due: string; status: 'pending' | 'sent' | 'received'; notes: string; package?: PackageSummary };
const STATUSES: Entry['status'][] = ['pending', 'sent', 'received'];
const EMPTY: Omit<Entry, 'id'> = { scene: '', item: '', version: '', recipient: '', due: '', status: 'pending', notes: '' };

/** What goes to the editor and when: dailies, audio, notes, the cut. Whether it has been sent and whether it arrived. */
export function EditorialView() {
  const { project, userId, isOwner } = useStudio();
  const canShape = useCanShape(project.id, isOwner);
  const { items, shown, save, remove, canWrite, readOnlyReason } = useSettingsList('editorial');
  // Every package card's receipts in one read, not one call per card.
  const packageIds = shown.filter((m) => m.package).map((m) => packageAckId(m.id)).join(',');
  const acksLoaded = useLoad(`package-acks:${project.id}:${packageIds}`, () => listChangeAcksForNotes(project.id, packageIds ? packageIds.split(',') : []));
  const acksByPackage = acksLoaded.data ?? new Map<string, ChangeAck[]>();
  const t = useRecordTargets();
  const links = useLinkTargets();
  const [draft, setDraft] = useState<Omit<Entry, 'id'>>(EMPTY);

  const add = async () => {
    if (!draft.item.trim()) return;
    if (!(await save([...items, { ...draft, id: `ed-${Date.now()}` }]))) return;
    setDraft(EMPTY);
  };
  const setStatus = async (id: string, status: Entry['status']) => { await save(items.map((i) => (i.id === id ? { ...i, status } : i))); };

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 900 }}>
      <ToolHeader icon={<Send size={16} />} eyebrow={PRODUCTION_VIEW_GROUP.editorial} title="Editorial handoff" purpose="What goes to editorial and whether it has been delivered." summary={<>{items.length} items · {items.filter((i) => i.status === 'received').length} received</>} />
      <EditorPackagePanel editorialItems={items} onSaveEditorial={save} />
      {canWrite ? (
      <div className={s.panel} style={{ padding: 12 }}>
        <div className={s.row} style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <SceneLinkField scenes={t.scenes} loading={t.scenesLoading} failed={t.scenesFailed} onRetry={t.reloadScenes} sceneById={t.sceneById} ids={draft.scene_ids ?? []} text={draft.scene} onChange={(n) => setDraft({ ...draft, scene: n.text, scene_ids: n.ids })} placeholder="12" />
          <label className={s.field} style={{ flex: '1 1 180px' }}>
            <span className={s.label}>Item</span>
            <Input size="sm" value={draft.item} onChange={(e) => setDraft({ ...draft, item: e.target.value })} placeholder="Day 3 dailies" />
          </label>
          <label className={s.field} style={{ flex: '0 0 90px' }}>
            <span className={s.label}>Version</span>
            <Input size="sm" value={draft.version} onChange={(e) => setDraft({ ...draft, version: e.target.value })} placeholder="v1" />
          </label>
          <LinkField label="To" options={links.people} id={draft.person_id} text={draft.recipient} placeholder="Editor" otherLabel="Someone off the crew (an outside editor)…" flex="1 1 160px"
            onChange={(n) => setDraft({ ...draft, person_id: n.id, recipient: n.text })} />
          <label className={s.field} style={{ flex: '0 0 140px' }}>
            <span className={s.label}>Due</span>
            <Input size="sm" type="date" value={draft.due} onChange={(e) => setDraft({ ...draft, due: e.target.value })} />
          </label>
          <Button variant="primary" size="sm" onClick={add} disabled={!draft.item.trim()}><Plus size={12} /> Log</Button>
        </div>
        <label className={s.field} style={{ marginTop: 8 }}>
          <span className={s.label}>Notes</span>
          <Textarea  value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} rows={2} />
        </label>
      </div>
      ) : <ReadOnlyNote reason={readOnlyReason} />}
      {items.length === 0 && <EmptyState icon={null} title="Nothing handed to editorial yet" subtitle="Log each handoff with what went and whether it was delivered." />}
      {items.length > 0 && shown.length === 0 && <p className={s.hint}>No records match your search.</p>}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {shown.map((m) => (
          <li key={m.id} className={s.panel} style={{ padding: 12 }}>
            <div className={s.row} style={{ gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, flex: 1, minWidth: 0 }}>{m.item}</span>
              {sceneChip(m, t.sceneById) && <span className={s.tagText}>Sc {sceneChip(m, t.sceneById)}</span>}
              {m.version && <span className={s.tagText}>{m.version}</span>}
              {linkedName(m.person_id, m.recipient, links.personById) && <span className={s.hint}>to {linkedName(m.person_id, m.recipient, links.personById)}</span>}
              {m.due && <span className={s.hint}>due {m.due}</span>}
              <SteppedDisc compact label={`Status of ${m.item}`} value={m.status} disabled={!canWrite}
                options={STATUSES.map((st) => ({ value: st, label: st }))} onChange={(st) => void setStatus(m.id, st)} />
              {canWrite && <Button variant="quiet" size="sm" onClick={() => remove(m.id)} title="Delete"><Trash2 size={12} /></Button>}
            </div>
            {m.notes && <p className={s.hint} style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{m.notes}</p>}
            {m.package && <PackageCard m={m} projectId={project.id} userId={userId} canShape={canShape} acks={acksByPackage.get(packageAckId(m.id)) ?? []} onAcked={() => void acksLoaded.reload()} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

function PackageCard({ m, projectId, userId, canShape, acks, onAcked }: { m: Entry; projectId: string; userId: string | null; canShape: boolean; acks: ChangeAck[]; onAcked: () => void }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const pkg = m.package;
  if (!pkg) return null;
  const nameOf = (uid: string) => (acks ?? []).find((a) => a.user_id === uid)?.username ?? 'Crew';
  const receipts = packageReceipts((acks ?? []).map((a) => ({ note_id: packageAckId(m.id), user_id: a.user_id })), m.id, pkg.told, nameOf);
  const mine = !!userId && (acks ?? []).some((a) => a.user_id === userId);
  const selected = pkg.scenes.reduce((n, s) => n + s.selected, 0);
  const ack = async () => {
    if (!userId || busy) return;
    setBusy(true);
    try {
      await acknowledgeChange(projectId, packageAckId(m.id), userId);
      toast('Package received. Thanks.', 'success');
      onAcked();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not say you have it. Try again.', 'error');
    } finally { setBusy(false); }
  };
  return (
    <div style={{ marginTop: 8, borderTop: '1px solid rgba(var(--ink-rgb), 0.08)', paddingTop: 8, display: 'grid', gap: 6 }}>
      <p className={s.hint} style={{ margin: 0 }}>
        Package v{m.version.replace(/^v/i, '')} · {pkg.scenes.length} scenes · {selected} circled takes · {pkg.attention.length === 0 ? 'nothing missing' : `${pkg.attention.length} not ready yet`} · sent {new Date(pkg.sent_at).toLocaleDateString()}
      </p>
      {pkg.attention.length > 0 && (
        <ul aria-label="Not ready in this package" style={{ margin: 0, paddingLeft: 16 }}>
          {pkg.attention.map((a) => <li key={a} className={s.hint} style={{ color: 'var(--warn)' }}>{a}</li>)}
        </ul>
      )}
      <div className={s.row} style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className={s.hint}>
          {canShape
            ? <>{receipts.received.length ? `Received: ${receipts.received.join(', ')}` : 'No one has said they have it yet.'}{receipts.waiting > 0 ? ` · ${receipts.waiting} still waiting` : ''}</>
            : <>{mine ? 'You have this package.' : 'You have not marked this package as received yet.'}</>}
        </span>
        <span style={{ marginLeft: 'auto' }}>
          {mine
            ? (canShape ? <span className={s.hint}>You have this package</span> : null)
            : <Button type="button" size="sm" disabled={busy || !userId} onClick={() => void ack()}>I have this package</Button>}
        </span>
      </div>
    </div>
  );
}
