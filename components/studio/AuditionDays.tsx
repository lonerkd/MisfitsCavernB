'use client';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { undoableDelete } from '@/lib/os/undo-rows';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';
import { PrintButton } from '@/components/ui/PrintButton';
import {
  listAuditionDays, createAuditionDay, updateAuditionDay, deleteAuditionDay, addAuditionSlot, updateAuditionSlot, removeAuditionSlot, issueAuditionDay,
  listAllCandidates, type AuditionDay,
} from '@/lib/supabase/casting';
import { notify } from '@/lib/supabase/notifications';
import { auditionDayDoc, auditionDayText, hhmm, nextSlotTime, type AuditionDayView } from '@/lib/casting/audition-day';
import { meetLinkIn } from '@/lib/google/meet';
import { MeetLinkButton } from '@/components/google/MeetLinkButton';
import { MeetActions } from '@/components/google/MeetActions';

const caption = { fontSize: 11, fontWeight: 700, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)', marginBottom: 10 } as const;
const when = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** Audition days: a kind of call sheet. A date, a general call, an address and a time slot per shortlisted candidate; issue it to tell the
 *  candidates who are on the platform, print it, or copy it as text. Everyone on the project reads; `casting.decide` writes. */
export function AuditionDays({ projectId, projectTitle, accent, logo, userId, canEdit, refreshKey }: {
  projectId: string; projectTitle: string; accent?: string | null; logo?: string | null; userId: string | null; canEdit: boolean; refreshKey?: number;
}) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [days, setDays] = useState<AuditionDay[]>([]);
  const [cands, setCands] = useState<Awaited<ReturnType<typeof listAllCandidates>>>([]);
  const [form, setForm] = useState({ date: '', call: '09:00', minutes: '15', address: '', notes: '' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => Promise.all([listAuditionDays(projectId), listAllCandidates(projectId)]).then(
    ([d, c]) => { setDays(d); setCands(c); },
    (e) => { toast(e instanceof Error ? e.message : 'Could not load the audition days. Try again.', 'error'); },
  ), [projectId, toast]);
  useEffect(() => { void load(); }, [load, refreshKey]);

  // Saves run one after another: a second edit made while the first is still saving (tabbing from one time to the next) waits its turn
  // instead of being dropped with the input still showing the unsaved value.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const pending = useRef(0);
  const run = (fn: () => Promise<unknown>, fail: string) => {
    pending.current += 1;
    setBusy(true);
    queue.current = queue.current.then(async () => {
      try { await fn(); await load(); } catch (e) { toast(e instanceof Error ? e.message : fail, 'error'); }
      finally { pending.current -= 1; if (pending.current === 0) setBusy(false); }
    });
    return queue.current;
  };

  const create = () => run(async () => {
    await createAuditionDay(projectId, { day_date: form.date, general_call: form.call || undefined, slot_minutes: Number(form.minutes) || undefined, location_address: form.address, notes: form.notes });
    setForm({ date: '', call: '09:00', minutes: '15', address: '', notes: '' });
    toast('Audition day added', 'success');
  }, 'Could not add the day. Try again.');

  const view = (d: AuditionDay): AuditionDayView => ({
    date: d.day_date, generalCall: d.general_call, slotMinutes: d.slot_minutes, address: d.location_address, notes: d.notes,
    slots: d.slots.map((s) => ({ id: s.id, time: s.slot_time, candidate: s.candidate, character: s.character, notes: s.notes, sides: s.sides })),
  });
  const generated = () => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

  const addSlot = (d: AuditionDay, candidateId: string) => {
    if (!candidateId) return;
    const time = nextSlotTime(d.general_call, d.slot_minutes, d.slots.map((s) => s.slot_time));
    if (!time) { toast('The day has no free slot left. Change the general call or the slot length.', 'error'); return; }
    return run(() => addAuditionSlot(projectId, d.id, candidateId, time), 'Could not add the candidate. Try again.');
  };
  const issue = (d: AuditionDay) => run(async () => {
    if (!userId) throw new Error('Sign in again to issue the day');
    await issueAuditionDay(d.id, userId);
    const failed: string[] = [];
    for (const s of d.slots.filter((x) => x.user_id)) {
      const err = await notify(s.user_id, { type: 'casting', title: `Audition on ${when(d.day_date)}`, body: `${projectTitle}: ${s.character}, ${hhmm(s.slot_time)}${d.location_address ? ` at ${d.location_address}` : ''}${s.sides ? `. Sides: ${s.sides}` : ''}${meetLinkIn(d.notes) ? `. Join on Google Meet: ${meetLinkIn(d.notes)}` : ''}` }, userId);
      if (err) failed.push(s.candidate);
    }
    if (failed.length) toast(`Issued, but ${failed.join(', ')} could not be told`, 'error');
    else toast('Audition day issued', 'success');
  }, 'Could not issue the day. Try again.');
  const copy = async (d: AuditionDay) => {
    try { await navigator.clipboard.writeText(auditionDayText(view(d), projectTitle)); toast('Audition day copied', 'success'); }
    catch { toast('Could not copy the audition day. Allow clipboard access in your browser, then try again.', 'error'); }
  };
  const del = async (d: AuditionDay) => {
    if (!await confirm(`Delete the audition day on ${when(d.day_date)}? Its slots go too. Ctrl/⌘ Z brings it back.`)) return;
    await run(() => undoableDelete({ label: `Deleted the audition day on ${when(d.day_date)}`, sources: [{ table: 'casting_audition_days', column: 'id', value: d.id }, { table: 'casting_audition_slots', column: 'day_id', value: d.id }], remove: () => deleteAuditionDay(d.id), after: () => load(), redoAfter: () => load() }), 'Could not delete the day. Try again.');
  };
  const drop = async (s: { id: string; candidate: string }) => {
    if (!await confirm(`Take ${s.candidate} off this day? Ctrl/⌘ Z brings them back.`)) return;
    await run(() => undoableDelete({ label: `Took ${s.candidate} off the day`, sources: [{ table: 'casting_audition_slots', column: 'id', value: s.id }], remove: () => removeAuditionSlot(s.id), after: () => load(), redoAfter: () => load() }), 'Could not remove the slot. Try again.');
  };

  const onDay = useMemo(() => new Map(days.map((d) => [d.id, new Set(d.slots.map((s) => s.candidate_id))])), [days]);

  if (!canEdit && days.length === 0) return null;
  return (
    <div style={{ marginBottom: 24 }} data-testid="audition-days">
      <div style={caption}>Audition days</div>
      {days.length === 0 && <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', marginBottom: 8 }}>No audition day planned yet.</div>}
      <div style={{ display: 'grid', gap: 10, marginBottom: 10 }}>
        {days.map((d) => (
          <div key={d.id} data-testid="audition-day" style={{ padding: 12, border: '1px solid var(--border)', borderRadius: 8, display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 13 }}>{when(d.day_date)}</strong>
              <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>
                call {hhmm(d.general_call)} · {d.slot_minutes} min each{d.location_address ? ` · ${d.location_address}` : ''}{d.issued_at ? ' · issued' : ' · not issued'}
              </span>
              <span style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <PrintButton label="the audition day" build={() => auditionDayDoc(view(d), { project: projectTitle, accent, logo, generated: generated() })} />
                <Button type="button" variant="quiet" size="sm" onClick={() => void copy(d)}>Copy as text</Button>
                {canEdit && <Button type="button" variant="quiet" size="sm" onClick={() => void issue(d)} disabled={busy || d.slots.length === 0}>{d.issued_at ? 'Issue again' : 'Issue'}</Button>}
                {canEdit && <Button type="button" variant="quiet" size="sm" onClick={() => void del(d)} aria-label="Delete this audition day">×</Button>}
              </span>
            </div>
            {d.notes && <div style={{ fontSize: 12, color: 'var(--fg-muted)', whiteSpace: 'pre-wrap' }}>{d.notes}</div>}
            {meetLinkIn(d.notes)
              ? <MeetActions link={meetLinkIn(d.notes)!} mine={canEdit} projectId={projectId} postText={`Audition day ${when(d.day_date)}, call ${hhmm(d.general_call)}. Remote callbacks on Google Meet:`} />
              : canEdit && <div><MeetLinkButton label="Add a Meet link for remote callbacks" onLink={(link) => void run(() => updateAuditionDay(d.id, { notes: [d.notes, `Meet: ${link}`].filter(Boolean).join('\n') }), 'Could not save the Meet link. Try again.')} /></div>}
            {d.slots.length === 0 && <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>No one scheduled yet.</div>}
            {d.slots.map((s) => (
              <div key={s.id} data-testid="audition-slot" style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12 }}>
                {canEdit
                  ? <Input size="sm" key={`${s.id}-${s.slot_time}`} type="time" defaultValue={hhmm(s.slot_time)} aria-label={`Time for ${s.candidate}`} style={{ width: 120 }}
                      onBlur={(e) => { const v = e.target.value; if (v && v !== hhmm(s.slot_time)) void run(() => updateAuditionSlot(s.id, { slot_time: v }), 'Could not change the time. Try again.'); }} />
                  : <span style={{ fontFamily: 'var(--mono)' }}>{hhmm(s.slot_time)}</span>}
                <span style={{ flex: 1 }}>{s.candidate} <span style={{ color: 'var(--fg-dim)' }}>({s.character})</span></span>
                {canEdit
                  ? <Input size="sm" key={`${s.id}-sides-${s.sides ?? ''}`} defaultValue={s.sides ?? ''} maxLength={200} placeholder="Sides: scenes or pages" aria-label={`Sides for ${s.candidate}`} style={{ width: 180 }}
                      onBlur={(e) => { const v = e.target.value.trim(); if (v !== (s.sides ?? '')) void run(() => updateAuditionSlot(s.id, { sides: v || null }), 'Could not save the sides. Try again.'); }} />
                  : s.sides && <span style={{ color: 'var(--fg-muted)' }}>Sides: {s.sides}</span>}
                {canEdit && <Button type="button" variant="quiet" size="sm" onClick={() => void drop(s)} aria-label={`Take ${s.candidate} off this day`}>×</Button>}
              </div>
            ))}
            {canEdit && (
              <Select size="sm" value="" onChange={(e) => void addSlot(d, e.target.value)} aria-label="Add a candidate to this day" style={{ width: 'auto', maxWidth: 320 }}>
                <option value="">{cands.length ? 'Add a candidate…' : 'Shortlist candidates first'}</option>
                {cands.filter((c) => !onDay.get(d.id)?.has(c.id)).map((c) => <option key={c.id} value={c.id}>{c.name} ({c.character_name})</option>)}
              </Select>
            )}
          </div>
        ))}
      </div>
      {canEdit && (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <Input size="sm" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} aria-label="Audition date" style={{ width: 150 }} />
          <Input size="sm" type="time" value={form.call} onChange={(e) => setForm({ ...form, call: e.target.value })} aria-label="General call" style={{ width: 120 }} />
          <Input size="sm" type="number" min={5} max={120} value={form.minutes} onChange={(e) => setForm({ ...form, minutes: e.target.value })} aria-label="Minutes per candidate" style={{ width: 80 }} />
          <Input size="sm" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Address" aria-label="Audition address" style={{ flex: '1 1 160px', minWidth: 0 }} />
          <Input size="sm" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Notes" aria-label="Audition day notes" style={{ flex: '2 1 180px', minWidth: 0 }} />
          <Button type="button" onClick={() => void create()} disabled={busy || !form.date} variant="primary" size="sm">Add audition day</Button>
        </div>
      )}
    </div>
  );
}
