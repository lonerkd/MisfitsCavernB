'use client';

import React, { useState } from 'react';
import { FileUp } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { locationKey, placeName, studio, type ProjectDocument, type ProjectLocation } from '@/lib/studio';
import { useSettingsList } from './useSettingsList';
import { ReadOnlyNote } from './ReadOnlyNote';
import { useStudio } from '../StudioContext';
import s from '../studio.module.css';
import { Button } from '@/components/ui/Button';

/** An entry of the old Permits list, as a permit document: the status it had, who issued it, when it ends, its place when the name matches one. */
export function permitAsDocument(
  p: { location: string; location_id?: string | null; permitType: string; issuedBy: string; expiry: string; status: 'pending' | 'approved' | 'expired' },
  locations: Pick<ProjectLocation, 'id' | 'name'>[],
) {
  // The place the entry links to (3.79), else the record named for the whole text, else its place (rooms of one place are one
  // location: "HOUSE - KITCHEN" is in HOUSE).
  const place = (p.location_id ? locations.find((l) => l.id === p.location_id) : undefined)
    ?? locations.find((l) => locationKey(l.name) === locationKey(p.location))
    ?? locations.find((l) => locationKey(l.name) === placeName(p.location));
  return {
    kind: 'permit' as const,
    title: `${p.permitType.trim() || 'Permit'} — ${p.location.trim() || 'no place'}`.slice(0, 200),
    status: p.status === 'pending' ? 'pending' : 'done',
    location_id: place?.id ?? null,
    party: p.issuedBy.trim() || null,
    expires_on: /^\d{4}-\d{2}-\d{2}$/.test(p.expiry) ? p.expiry : null,
  };
}

/** A permit document that is already the copy of this entry: same title, place and end date. */
export function sameAsCopy(d: Pick<ProjectDocument, 'title' | 'location_id' | 'expires_on'>, fields: ReturnType<typeof permitAsDocument>) {
  return d.title === fields.title && (d.location_id ?? null) === fields.location_id && (d.expires_on ?? null) === fields.expires_on;
}

/**
 * Permits written in the old Permits list, before Paperwork became their one home (owner, 2026-12-05). Copying makes each a permit
 * document; the old entry stays, marked as copied, so nothing is lost and nothing is copied twice.
 */
export function OlderPermits({ locations, onAdded }: { locations: Pick<ProjectLocation, 'id' | 'name'>[]; onAdded: (row: ProjectDocument) => void }) {
  const { project } = useStudio();
  const { toast } = useToast();
  const { items, save, canWrite, readOnlyReason } = useSettingsList('permits', { find: false });
  const [busy, setBusy] = useState(false);
  const left = items.filter((i) => !i.copiedTo);
  if (left.length === 0) return null;

  const copy = async () => {
    if (busy) return;
    setBusy(true);
    const copied = new Map<string, string>();
    try {
      // Read the permits as they are now, not as this page last saw them: an entry someone already copied (another person, or a run
      // whose marker failed to save) matches its document and is linked to it, never copied twice.
      const existing = (await studio.listDocuments(project.id)).filter((d) => d.kind === 'permit');
      for (const p of left) {
        const fields = permitAsDocument(p, locations);
        const twin = existing.find((d) => sameAsCopy(d, fields));
        const doc = twin ?? await studio.addDocument(project.id, fields);
        if (!twin) { onAdded(doc); existing.push(doc); }
        copied.set(p.id, doc.id);
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not copy the permits', 'error');
    } finally {
      if (copied.size > 0 && await save(items.map((i) => (copied.has(i.id) ? { ...i, copiedTo: copied.get(i.id) } : i)))) {
        toast(copied.size === 1 ? 'Copied 1 permit into Paperwork' : `Copied ${copied.size} permits into Paperwork`, 'success');
      }
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="older-permits" className={s.panel} style={{ padding: 14 }}>
      <h3 id="older-permits" className={s.hint} style={{ margin: '0 0 6px', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)' }}>From the old Permits list · {left.length}</h3>
      <p className={s.hint} style={{ margin: '0 0 8px' }}>Permits now live with the paperwork, where each one keeps its file and when it ends. Copy these in; the old list is kept.</p>
      <ul style={{ listStyle: 'none', margin: '0 0 10px', padding: 0, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
        {left.map((p) => <li key={p.id}>{p.location}{p.permitType ? ` · ${p.permitType}` : ''} <span className={s.hint}>({p.status}{p.expiry ? `, ends ${p.expiry}` : ''})</span></li>)}
      </ul>
      {canWrite ? <Button type="button" variant="primary" size="sm" onClick={() => void copy()} disabled={busy}><FileUp size={12} /> {busy ? 'Copying…' : `Copy ${left.length === 1 ? 'it' : `all ${left.length}`} into Paperwork`}</Button> : <ReadOnlyNote reason={readOnlyReason} />}
    </section>
  );
}
