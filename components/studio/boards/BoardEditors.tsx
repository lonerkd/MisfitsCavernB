'use client';

import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { useToast } from '@/components/ui/Toast';
import { grantBoardEditor, listShapers, revokeBoardEditor, type BoardEditor } from '@/lib/studio/boardEditors';
import type { TeamMember } from '@/lib/supabase/crew-management';
import s from '../studio.module.css';

/**
 * Who else may edit a board whose access keeps editing to people who shape the project (view or private).
 * One switch per person on the crew; only people who shape the project see this, and the database refuses anyone else.
 * The board's owner and leads always edit, so they are not listed.
 */
export function BoardEditors({ projectId, boardId, ownerId, team, rows, onChanged }: {
  projectId: string;
  boardId: string;
  team: TeamMember[];
  rows: BoardEditor[];
  ownerId: string | null | undefined;
  onChanged: () => Promise<void> | void;
}) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const granted = new Set(rows.filter((r) => r.board_id === boardId).map((r) => r.user_id));
  // People who already edit by their role (the owner, leads, contributors) are not offered.
  const [shapers, setShapers] = useState<Set<string> | null>(null);
  useEffect(() => {
    if (!open || shapers) return;
    let alive = true;
    listShapers(projectId, ownerId).then(
      (set) => { if (alive) setShapers(set); },
      () => { if (alive) toast('Could not load the crew. Close this and open it again.', 'error'); },
    );
    return () => { alive = false; };
  }, [open, shapers, projectId, ownerId, toast]);
  const offered = team.filter((m) => shapers && !shapers.has(m.id));

  const flip = async (m: TeamMember, on: boolean) => {
    setBusy(m.id);
    try {
      if (on) await grantBoardEditor(projectId, boardId, m.id); else await revokeBoardEditor(boardId, m.id);
      await onChanged();
    } catch (e) {
      toast(`Could not ${on ? 'share the board with' : 'stop sharing the board with'} ${m.name}. ${e instanceof Error ? e.message : ''}`.trim(), 'error');
    } finally { setBusy(null); }
  };

  return (
    <>
      <Button variant="quiet" size="sm" leftIcon={<Users aria-hidden />} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {granted.size ? `Also edited by ${granted.size}` : 'Let someone edit'}
      </Button>
      {open && (
        <div role="group" aria-label="People who may edit this board" className={s.hint} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, width: '100%' }}>
          {!shapers ? <span>Loading the crew…</span> : offered.length === 0
            ? <span>Everyone on the crew already edits by their role.</span>
            : offered.map((m) => (
              <DiscSwitch key={m.id} compact hideState text={m.name} label={m.name} on={granted.has(m.id)} disabled={busy === m.id} onChange={() => void flip(m, !granted.has(m.id))} />
            ))}
        </div>
      )}
    </>
  );
}
