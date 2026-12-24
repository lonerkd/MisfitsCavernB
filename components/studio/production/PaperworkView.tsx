'use client';

import { undoableDelete } from '@/lib/os/undo-rows';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileCheck2, FileUp, Lightbulb, Plus, Trash2 } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { useMyCapabilities } from '@/lib/roles/capabilities';
import { NeedsCapability } from '@/components/roles/NeedsCapability';
import {
  DOC_KINDS, PAPERS_BUCKET, STATUS_LABEL, docState, locationRows, paperworkGaps, studio, useCastings, useDocuments, useProjectLocations,
  type DocKind, type DocStatus, type ProjectDocument, type Vendor,
} from '@/lib/studio';
import { useStudio } from '../StudioContext';
import { useDraft } from '@/lib/hooks/useDraft';
import { MentionInput, MentionText } from '@/components/film/Mentions';
import { syncMentions, useEntities } from '@/lib/film/links';
import { listSigningRequests, type SigningRequest } from '@/lib/supabase/signing';
import { SendForSignature, SigningStatus } from './SendForSignature';
import { cx, ErrorBar } from '../ui';
import { PrintButton } from '@/components/ui/PrintButton';
import { paperworkDoc } from '@/lib/studio/paperwork-print';
import { ToolHeader } from '../ToolHeader';
import s from '../studio.module.css';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { PRODUCTION_VIEW_GROUP } from '@/lib/os/progress';
import { OlderPermits } from './OlderPermits';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';

type CrewRow = { user_id: string; username: string; craft: string | null };

const TONE: Record<string, string | undefined> = { done: 'var(--ok)', open: undefined, warn: 'var(--warn)', bad: 'var(--danger)' };

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * The production's paperwork — permits, insurance, releases, contracts —
 * each with where it stands, who or what it's with, when it expires, and the
 * file (kept out of the library, private). "Still needed" reads the
 * production itself: a permit for each location that needs one, a release for
 * everyone cast, a deal memo for the crew, insurance. The crew see only their
 * own paperwork here. What a role holds is its craft's `paperwork.read` (all of
 * it) and `paperwork.write` (add and edit); a document about you is yours
 * whatever your craft.
 */
export function PaperworkView({ crew, only, crewUnknown }: { crew: CrewRow[]; only?: DocKind; /** The crew has not been read (still loading, or the read failed). */ crewUnknown?: boolean }) {
  const { project, userId, scenes } = useStudio();
  const caps = useMyCapabilities(project.id);
  const readsAll = caps.can('paperwork.read');
  const canShape = caps.can('paperwork.write');
  const seesVendors = caps.can('budget.read');
  const docs = useDocuments(project.id);
  const locations = useProjectLocations(project.id);
  const castings = useCastings(project.id);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [requests, setRequests] = useState<SigningRequest[]>([]);
  // Which of this view's own reads failed: an empty list would read as "no vendors" or "never sent for signature".
  const [vendorsFailed, setVendorsFailed] = useState(false);
  const [requestsFailed, setRequestsFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [adding, setAdding] = useDraft<{ kind: DocKind; title: string } | null>('paperwork-adding', null);
  const { toast } = useToast();
  const today = localToday();

  useEffect(() => {
    if (!canShape) return;
    let alive = true;
    listSigningRequests(project.id).then((r) => { if (alive) { setRequests(r); setRequestsFailed(false); } }, () => { if (alive) setRequestsFailed(true); });
    return () => { alive = false; };
  }, [project.id, canShape, attempt]);
  const putRequest = (r: SigningRequest) => setRequests((all) => (all.some((x) => x.id === r.id) ? all.map((x) => (x.id === r.id ? r : x)) : [r, ...all]));
  useEffect(() => {
    if (!canShape || !seesVendors) return;
    let alive = true;
    studio.listVendors(project.id).then((v) => { if (alive) { setVendors(v); setVendorsFailed(false); } }, () => { if (alive) setVendorsFailed(true); });
    return () => { alive = false; };
  }, [project.id, canShape, seesVendors, attempt]);

  const gapsAll = useMemo(() => (canShape ? paperworkGaps({
    docs: docs.rows,
    locations: locations.rows.map((l) => ({ id: l.id, name: l.name, permit: l.permit })),
    castings: castings.rows,
    crew,
  }) : []), [canShape, docs.rows, locations.rows, castings.rows, crew]);
  // Permits (and any one kind) open as this same paperwork, narrowed to that kind (owner, 2026-12-05: Paperwork is permits' one home).
  const rows = only ? docs.rows.filter((d) => d.kind === only) : docs.rows;
  // Permits also offer the exteriors no one has checked yet (what the old Permits list suggested), so the script still says where to ask.
  const unchecked = useMemo(() => (only === 'permit' && canShape
    ? locationRows(scenes.rows, locations.rows)
      .filter((r) => r.scenes.length > 0 && r.exterior && (r.record?.permit ?? 'unknown') === 'unknown')
      .filter((r) => !docs.rows.some((d) => d.kind === 'permit' && (r.record ? d.location_id === r.record.id : d.title.toUpperCase().includes(r.name))))
      .map((r) => ({ key: `check:${r.name}`, kind: 'permit' as DocKind, title: `Filming permit — ${r.name}`, why: 'An exterior no one has checked for a permit yet.', location_id: r.record?.id ?? null, person_id: null }))
    : []), [only, canShape, scenes.rows, locations.rows, docs.rows]);
  const gaps = only ? [...gapsAll.filter((g) => g.kind === only), ...unchecked] : gapsAll;
  const onlyKind = only ? DOC_KINDS.find((k) => k.id === only) : undefined;

  const add = async (fields: Parameters<typeof studio.addDocument>[1]) => {
    try { docs.upsertLocal(await studio.addDocument(project.id, fields)); setAdding(null); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not add the document', 'error'); }
  };

  const byKind = DOC_KINDS.map((k) => ({ ...k, rows: rows.filter((d) => d.kind === k.id) })).filter((g) => g.rows.length);
  const soon = rows.filter((d) => { const t = docState(d, today).tone; return t === 'bad' || (t === 'warn' && d.expires_on); });

  return (
    <div className={s.stack} style={{ gap: 24, maxWidth: 960 }}>
      <ToolHeader icon={<FileCheck2 size={16} />} eyebrow={only === 'permit' ? PRODUCTION_VIEW_GROUP.permit : PRODUCTION_VIEW_GROUP.paperwork}
        title={onlyKind ? (readsAll ? onlyKind.plural : `Your ${onlyKind.plural.toLowerCase()}`) : readsAll ? 'Paperwork' : 'Your paperwork'}
        purpose={only === 'permit' ? 'Every permit, from the places that need one, with its file and when it ends. Kept with the rest of the paperwork.' : 'Permits, insurance, releases and contracts, and what is still needed.'} accent={project.accent_color}
        summary={<>{rows.filter((d) => d.status === 'done').length} of {rows.length} done{soon.length ? ` · ${soon.length} expiring or expired` : ''}</>}
        actions={<div style={{ display: 'flex', gap: 8 }}>
          {rows.length > 0 && <PrintButton label="the paperwork index" build={() => {
            if (crewUnknown) throw new Error('The crew has not been read yet, so the index would print without their names or what they still need.');
            const locName = new Map(locations.rows.map((l) => [l.id, l.name]));
            const who = new Map(crew.map((c) => [c.user_id, c.username]));
            return paperworkDoc({
              project: project.title, accent: project.accent_color, logo: project.logo_url,
              needed: gaps.map((g) => `${g.title}: ${g.why}`),
              groups: byKind.map((g) => ({
                label: g.plural,
                rows: g.rows.map((d) => ({
                  title: d.title,
                  with: (d.location_id ? locName.get(d.location_id) : null) ?? (d.person_id ? who.get(d.person_id) : null) ?? d.party ?? null,
                  status: docState(d, today).label, expires: d.expires_on, hasFile: !!d.storage_path,
                })),
              })),
              generated: new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }),
            });
          }} />}
          {canShape && <Button type="button" variant="quiet" size="sm" onClick={() => setAdding({ kind: only ?? 'other', title: '' })}><Plus size={12} /> {onlyKind ? `Add a ${onlyKind.label.toLowerCase()}` : 'Add a document'}</Button>}
        </div>} />

      {(vendorsFailed || requestsFailed) && <ErrorBar message={`Could not read ${[vendorsFailed && 'the vendors', requestsFailed && 'the signature requests'].filter(Boolean).join(' or ')}.`} onRetry={() => setAttempt((n) => n + 1)} />}

      {canShape && gaps.length > 0 && (
        <section aria-labelledby="paper-gaps" className={s.panel} style={{ padding: 12 }}>
          <h3 id="paper-gaps" className={s.hint} style={{ margin: '0 0 8px', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)' }}><Lightbulb size={12} aria-hidden /> Still needed</h3>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {gaps.map((g) => (
              <li key={g.key} className={s.row} style={{ gap: 10, flexWrap: 'wrap' }}>
                <span style={{ flex: '1 1 260px', fontSize: 13 }}>{g.title} <span className={s.hint}>— {g.why}</span></span>
                <Button type="button" variant="ghost" size="sm" aria-label={`Add ${g.title}`}
                  onClick={() => void add({ kind: g.kind, title: g.title, person_id: g.person_id ?? null, location_id: g.location_id ?? null })}>
                  <Plus size={12} /> Add
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {adding && (
        <form className={s.panel} style={{ padding: 12, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'end' }}
          onSubmit={(e) => { e.preventDefault(); if (adding.title.trim()) void add({ kind: only ?? adding.kind, title: adding.title.trim() }); }}>
          {/* Narrowed to one kind (Permits), a new document is that kind: one of another kind would vanish from this view. */}
          {!only && <label className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Kind</span>
            <Select size="sm" value={adding.kind} onChange={(e) => setAdding({ ...adding, kind: e.target.value as DocKind })}>
              {DOC_KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </Select></label>}
          <label className={s.stack} style={{ gap: 4, flex: '1 1 260px' }}><span className={s.hint}>Title</span>
            <Input size="sm" autoFocus value={adding.title} maxLength={200} onChange={(e) => setAdding({ ...adding, title: e.target.value })} placeholder="Equipment insurance certificate" /></label>
          <Button type="submit" variant="primary" size="sm" disabled={!adding.title.trim()}>Add</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setAdding(null)}>Cancel</Button>
        </form>
      )}

      {only === 'permit' && canShape && <OlderPermits locations={locations.rows} onAdded={docs.upsertLocal} />}

      {rows.length === 0 ? (
        readsAll ? <p className={s.hint}>{onlyKind ? `No ${onlyKind.plural.toLowerCase()} yet.` : 'No paperwork yet.'}</p> : <NeedsCapability className={s.hint} projectId={project.id} capability="paperwork.read" lead="Nothing for you yet. The production’s paperwork is held by the people who run it." />
      ) : byKind.map((g) => (
        <section key={g.id} aria-labelledby={`paper-${g.id}`} className={s.stack} style={{ gap: 6 }}>
          <h3 id={`paper-${g.id}`} className={s.hint} style={{ margin: 0, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)' }}>{g.plural} · {g.rows.length}</h3>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {g.rows.map((d) => (
              <DocItem key={d.id} doc={d} canShape={canShape} today={today} crew={crew} vendors={vendors} requests={requests.filter((r) => r.document_id === d.id)} onRequest={putRequest}
                locations={locations.rows.map((l) => ({ id: l.id, name: l.name }))} crewUnknown={crewUnknown} vendorsFailed={vendorsFailed} isMine={d.person_id === userId}
                onChange={(row, removedId) => { if (row) docs.upsertLocal(row); else if (removedId) docs.removeLocal(removedId); }} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function DocItem({ doc, canShape, today, crew, vendors, requests, onRequest, locations, isMine, onChange, crewUnknown, vendorsFailed }: {
  crewUnknown?: boolean; vendorsFailed: boolean;
  requests: SigningRequest[]; onRequest: (r: SigningRequest) => void;
  doc: ProjectDocument; canShape: boolean; today: string; crew: CrewRow[]; vendors: Vendor[];
  locations: { id: string; name: string }[]; isMine: boolean;
  onChange: (row: ProjectDocument | null, removedId?: string) => void;
}) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const { project, userId, openCard } = useStudio();
  const entities = useEntities(project.id);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const kind = doc.kind as DocKind;
  const st = docState(doc, today);
  const who = [
    doc.person_id ? (isMine ? 'you' : crew.find((c) => c.user_id === doc.person_id)?.username ?? 'crew member') : null,
    doc.location_id ? locations.find((l) => l.id === doc.location_id)?.name : null,
    doc.vendor_id ? vendors.find((v) => v.id === doc.vendor_id)?.name : null,
    doc.party,
  ].filter(Boolean).join(' · ');

  const save = async (patch: Parameters<typeof studio.updateDocument>[1]) => {
    try { onChange(await studio.updateDocument(doc.id, patch)); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not save', 'error'); }
  };
  // Notes can point at scenes, characters, places, days, tasks, documents and media; what they mention becomes links on this document's card.
  // Not at people: a document can be private to one person, so a mention notice could carry its words to someone who may not read it
  // (hub tasks, which the whole project reads, are where a person is @mentioned).
  const saveNotes = async (tokenised: string) => {
    try {
      onChange(await studio.updateDocument(doc.id, { notes: tokenised || null }));
      const problem = await syncMentions(project.id, doc.id, tokenised);
      if (problem) toast(`The note was saved, but its mentions weren’t: ${problem}`, 'error');
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not save the note', 'error'); }
  };
  const attach = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try { onChange(await studio.attachDocumentFile(doc, file)); toast('File attached', 'success'); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not attach the file', 'error'); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  };
  const openFile = async () => {
    if (!doc.storage_path) return;
    try { window.open(await studio.documentUrl(doc.storage_path), '_blank', 'noopener'); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not open the file', 'error'); }
  };
  const remove = async () => {
    // A signing request that points at the document is detached by the database and a member cannot re-point it (no update on
    // signing requests): only a document without one can be put back whole. Its file is kept while Undo is on offer.
    const signing = await studio.countDocumentSigning(doc.id);
    const canUndo = signing === 0;
    if (!(await confirm(`Remove “${doc.title}”${doc.file_name ? ' and its file' : ''}${canUndo ? '? Ctrl/⌘ Z brings it back while you stay in this session' : '? It has a signing request, so this cannot be undone'}.`))) return;
    try {
      if (!canUndo) await studio.deleteDocument(doc);
      else await undoableDelete({ label: `Removed “${doc.title}”`, sources: [{ table: 'project_documents', column: 'id', value: doc.id }], remove: () => studio.deleteDocument(doc, { keepFile: true }), after: () => onChange(doc), redoAfter: () => onChange(null, doc.id), file: doc.storage_path ? { bucket: PAPERS_BUCKET, path: doc.storage_path, table: 'project_documents', id: doc.id } : undefined });
      onChange(null, doc.id);
    }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not remove it', 'error'); }
  };

  return (
    <li className={s.panel} style={{ padding: 0 }}>
      <div className={s.row} style={{ gap: 10, padding: '10px 12px', flexWrap: 'wrap' }}>
        <span style={{ flex: '1 1 240px', minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 13 }}>{doc.title}</span>
          <span className={s.hint}>{who || 'Not linked to anyone yet'}{doc.expires_on ? ` · until ${doc.expires_on}` : ''}</span>
          {doc.notes && <span className={s.hint} style={{ display: 'block' }}><MentionText text={doc.notes} projectId={project.id} entities={entities.rows} /></span>}
        </span>
        <span className={s.hint} style={{ color: TONE[st.tone] }}>{st.label}</span>
        {doc.storage_path
          ? <Button type="button" variant="quiet" size="sm" onClick={() => void openFile()}>Open {doc.file_name}</Button>
          : <span className={s.hint}>No file</span>}
        {/* A document is an entity under its own id: its card holds what is attached to it (scenes, locations, people, tasks). */}
        <Button type="button" variant="ghost" size="sm" aria-label={`Open the card for ${doc.title}`} onClick={() => openCard(doc.id)}>Card</Button>
        {canShape && (doc.kind === 'release' || doc.kind === 'contract') && doc.status !== 'done' && (
          <Button type="button" variant="quiet" size="sm" aria-expanded={sending} onClick={() => setSending((v) => !v)}>Send for signature</Button>
        )}
        {canShape && <Button type="button" variant="ghost" size="sm" aria-expanded={open} aria-label={open ? `Done editing ${doc.title}` : `Edit ${doc.title}`} onClick={() => setOpen((v) => !v)}>{open ? 'Done' : 'Edit'}</Button>}
      </div>
      {canShape && <SigningStatus requests={requests} onChanged={(r) => { onRequest(r); }} />}
      {canShape && sending && (
        <SendForSignature projectId={project.id} projectTitle={project.title} userId={userId} documentId={doc.id} kind={doc.kind} crew={crew} personId={doc.person_id}
          onCreated={(r) => { onRequest(r); onChange({ ...doc, status: doc.status === 'done' ? 'done' : 'pending' }); }} onClose={() => setSending(false)} />
      )}
      {canShape && open && (
        <div style={{ padding: '0 12px 12px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10, alignItems: 'end' }}>
          <div className={s.row} style={{ gap: 6, gridColumn: '1 / -1', flexWrap: 'wrap' }}>
            <SteppedDisc compact label={`${doc.title} status`} value={doc.status}
              options={(['needed', 'pending', 'done'] as DocStatus[]).map((x) => ({ value: x, label: STATUS_LABEL[kind]?.[x] ?? x }))}
              onChange={(x) => void save({ status: x })} />
          </div>
          <div className={s.stack} style={{ gridColumn: '1 / -1', gap: 4 }}>
            <span className={s.hint}>Notes (type @ to mention a scene, person, place or file)</span>
            <MentionInput key={`n:${doc.notes ?? ''}`} entities={entities.rows} initial={doc.notes ?? ''} keep label={`Notes for ${doc.title}`} submitLabel={`Save notes for ${doc.title}`} placeholder="Notes" onSubmit={(t) => void saveNotes(t)} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--fg)' }} buttonStyle={{ minHeight: 36, padding: '0 12px', borderRadius: 8, border: '1px solid var(--border)', background: 'transparent', color: 'var(--fg)', cursor: 'pointer' }} />
          </div>
          <label className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Person (on the crew)</span>
            <Select size="sm" disabled={crewUnknown} value={doc.person_id ?? ''} onChange={(e) => void save({ person_id: e.target.value || null })}>
              <option value="">—</option>
              {crew.map((c) => <option key={c.user_id} value={c.user_id}>{c.username}{c.craft ? ` (${c.craft})` : ''}</option>)}
            </Select></label>
          <label className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Location</span>
            <Select size="sm" value={doc.location_id ?? ''} onChange={(e) => void save({ location_id: e.target.value || null })}>
              <option value="">—</option>
              {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </Select></label>
          <label className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Vendor</span>
            <Select size="sm" disabled={vendorsFailed} value={doc.vendor_id ?? ''} onChange={(e) => void save({ vendor_id: e.target.value || null })}>
              <option value="">—</option>
              {vendors.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </Select></label>
          <label className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Other party</span>
            <Input size="sm" defaultValue={doc.party ?? ''} key={`p:${doc.party}`} maxLength={200}
              onBlur={(e) => { const v = e.target.value.trim() || null; if (v !== doc.party) void save({ party: v }); }} /></label>
          <label className={s.stack} style={{ gap: 4 }}><span className={s.hint}>Expires</span>
            <Input size="sm" type="date" defaultValue={doc.expires_on ?? ''} key={`x:${doc.expires_on}`}
              onBlur={(e) => { const v = e.target.value || null; if (v !== doc.expires_on) void save({ expires_on: v }); }} /></label>
          <div className={s.row} style={{ gap: 8 }}>
            <input ref={fileRef} type="file" accept="application/pdf,image/*" className="sr-only" id={`file-${doc.id}`}
              onChange={(e) => void attach(e.target.files?.[0])} />
            <label htmlFor={`file-${doc.id}`} className={cx(s.btn, s.small)} style={{ cursor: 'pointer' }}>
              <FileUp size={12} /> {busy ? 'Uploading…' : doc.storage_path ? 'Replace file' : 'Attach file'}
            </label>
            <Button type="button" variant="ghost" size="sm" aria-label={`Remove ${doc.title}`} onClick={() => void remove()}><Trash2 size={12} /></Button>
          </div>
        </div>
      )}
    </li>
  );
}
