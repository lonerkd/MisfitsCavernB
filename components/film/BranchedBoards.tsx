'use client';

// Where a thing went: the boards started from it with "Branch from here" (mood_boards.origin_entity_id). Read only; the
// database hides a private board from anyone who cannot see it. A thing nothing was branched from shows nothing.
import React, { useEffect, useState } from 'react';
import { listBoardsBranchedFrom, type BranchedBoard } from '@/lib/supabase/board-origins';
import { Button } from '@/components/ui/Button';

export function BranchedBoards({ projectId, entityId, onOpen }: { projectId: string; entityId: string; onOpen: (boardId: string) => void }) {
  const [read, setRead] = useState<{ key: string; rows: BranchedBoard[] | null } | null>(null);
  const [tries, setTries] = useState(0);
  const key = `${projectId}:${entityId}:${tries}`;

  useEffect(() => {
    let live = true;
    listBoardsBranchedFrom(projectId, entityId)
      .then((rows) => { if (live) setRead({ key, rows }); })
      .catch(() => { if (live) setRead({ key, rows: null }); });
    return () => { live = false; };
  }, [projectId, entityId, key]);

  // Until this card's own read is in, say nothing: never the last card's boards.
  if (read?.key !== key) return null;
  if (!read.rows) {
    return (
      <p role="alert" style={{ color: 'var(--danger)', fontSize: 12 }}>
        Could not load the boards branched from this. <Button type="button" variant="ghost" size="sm" onClick={() => setTries((n) => n + 1)}>Try again</Button>
      </p>
    );
  }
  if (!read.rows.length) return null;
  return (
    <section aria-label="Boards branched from this">
      <h3 style={{ margin: '16px 0 6px', fontSize: 12, color: 'var(--fg-muted)', fontWeight: 600 }}>Boards branched from this</h3>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4 }}>
        {read.rows.map((b) => (
          <li key={b.id}>
            <Button type="button" variant="quiet" size="sm" fullWidth onClick={() => onOpen(b.id)}>
              {b.name}{b.folded_at ? ' (folded)' : ''}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
