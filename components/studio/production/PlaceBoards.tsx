'use client';

import React, { useEffect, useState } from 'react';
import { ImageIcon, Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { openBoard } from '@/lib/studio/canvas-nav';
import { createPlaceBoard, listPlaceBoards, type PlaceBoard } from '@/lib/supabase/place-boards';
import { useStudio } from '../StudioContext';
import s from '../studio.module.css';

/** A place's mood boards on the Locations screen: the boards that start from it (by id, so a rename keeps them), and a way to start one. */
export function PlaceBoards({ place }: { place: { id: string; name: string } }) {
  const { project, userId } = useStudio();
  const { toast } = useToast();
  const [tries, setTries] = useState(0);
  const [busy, setBusy] = useState(false);
  // The read is kept with the key it was made for, so a place's boards never show under another place.
  const key = `${project.id}:${place.id}:${tries}`;
  const [read, setRead] = useState<{ key: string; boards: PlaceBoard[] | null } | null>(null);
  useEffect(() => {
    let live = true;
    listPlaceBoards(project.id, place.id)
      .then((boards) => { if (live) setRead({ key, boards }); })
      .catch(() => { if (live) setRead({ key, boards: null }); });
    return () => { live = false; };
  }, [project.id, place.id, key]);
  const current = read?.key === key ? read : null;
  const boards = current?.boards ?? null;
  const failed = current !== null && current.boards === null;
  const load = () => setTries((n) => n + 1);

  const start = async () => {
    setBusy(true);
    try {
      const made = await createPlaceBoard(project.id, userId, place);
      openBoard(made.id);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start the board. Try again.', 'error');
      load();
    } finally { setBusy(false); }
  };

  return (
    <section aria-label={`${place.name} mood boards`} data-testid="place-boards" className={s.stack} style={{ gap: 6 }}>
      <div className={s.hint} style={{ color: 'var(--fg)' }}>Mood boards</div>
      {failed && (
        <p role="alert" className={s.hint} style={{ margin: 0, color: 'var(--danger)' }}>
          Could not load this place’s boards. <Button type="button" variant="ghost" size="sm" onClick={load}>Try again</Button>
        </p>
      )}
      {boards && boards.length === 0 && <p className={s.hint} style={{ margin: 0 }}>No board yet. Start one to gather the look of this place: the light, the details, what to dress.</p>}
      {boards && boards.length > 0 && (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {boards.map((b) => (
            <li key={b.id}>
              <Button type="button" variant="quiet" size="sm" onClick={() => openBoard(b.id)}>
                <ImageIcon size={12} aria-hidden /> {b.name}{b.folded_at ? ' (folded)' : ''}{b.access === 'private' ? ' · private' : ''}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div><Button type="button" variant="ghost" size="sm" onClick={() => void start()} disabled={busy}><Plus size={12} aria-hidden /> {busy ? 'Starting…' : 'Start a board'}</Button></div>
    </section>
  );
}
