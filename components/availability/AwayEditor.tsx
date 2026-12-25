'use client';

// The dates you can't work: a day or a range, with a private note. The
// productions you're on see the dates (never the note) when they plan shoot
// days.

import { Button } from '@/components/ui/Button';
import { IconButton } from '@/components/ui/IconButton';
import { Input } from '@/components/ui/Input';
import css from './away.module.css';
import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { describeRange, localToday, rangeProblem, useMyUnavailability } from '@/lib/availability';

export function AwayEditor({ userId }: { userId: string | null }) {
  const { toast } = useToast();
  const { rows, loaded, error, add, remove } = useMyUnavailability(userId);
  const [starts, setStarts] = useState('');
  const [ends, setEnds] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const today = localToday();
  const current = rows.filter((r) => r.ends_on >= today);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const last = ends || starts;
    const problem = rangeProblem(starts, last);
    if (problem) { toast(problem, 'error'); return; }
    setBusy(true);
    try {
      await add({ starts_on: starts, ends_on: last, note: note.trim() || null });
      setStarts(''); setEnds(''); setNote('');
      toast(`Saved. You're away ${describeRange(starts, last)}.`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : "Couldn't save those dates. Try again.", 'error');
    } finally {
      setBusy(false);
    }
  };

  const drop = async (id: string, text: string) => {
    try { const offered = await remove(id); toast(offered ? `Removed ${text}. Ctrl/⌘ Z brings it back.` : `Removed ${text}`, 'success'); }
    catch (err) { toast(err instanceof Error ? err.message : "Couldn't remove those dates. Try again.", 'error'); }
  };

  return (
    <section aria-labelledby="away-title">
      <h2 id="away-title" className={css.title}>Dates you’re away</h2>
      <p className={css.note}>
        Productions you’re on see these dates when they plan shoot days. They never see your note.
      </p>
      {error && <p role="alert" className={css.error}>{error}</p>}
      {loaded && current.length > 0 && (
        <ul aria-label="Dates you’re away" className={css.list}>
          {current.map((r) => {
            const text = describeRange(r.starts_on, r.ends_on);
            return (
              <li key={r.id} className={css.item}>
                <span>{text}</span>
                {r.note && <span className={css.itemNote}>{r.note}</span>}
                <IconButton label={`Remove ${text}`} className={css.remove} onClick={() => drop(r.id, text)}>
                  <X size={16} aria-hidden />
                </IconButton>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={submit} className={css.form}>
        <div>
          <label htmlFor="away-from" className={css.label}>From</label>
          <Input id="away-from" type="date" value={starts} min={today} onChange={(e) => setStarts(e.target.value)} required />
        </div>
        <div>
          <label htmlFor="away-to" className={css.label}>To (optional)</label>
          <Input id="away-to" type="date" value={ends} min={starts || today} onChange={(e) => setEnds(e.target.value)} />
        </div>
        <div>
          <label htmlFor="away-note" className={css.label}>Note (only you see it)</label>
          <Input id="away-note" type="text" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="e.g. another shoot" />
        </div>
        <Button type="submit" variant="quiet" size="md" isLoading={busy} disabled={!userId}>Add dates</Button>
      </form>
    </section>
  );
}
