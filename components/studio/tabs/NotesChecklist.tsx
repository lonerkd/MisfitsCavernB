'use client';

import { Button } from '@/components/ui/Button';
import React, { useEffect, useState } from 'react';
import { CheckSquare, Plus, Trash2 } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { DiscSwitch } from '@/components/ui/DiscSwitch';
import { useConfirm } from '@/components/ui/Confirm';
import { addTask, deleteTask, listTasks, restoreTask, updateTask, type TaskRow } from '@/lib/supabase/project-hub';
import { pushUndo, undoOrigin } from '@/lib/os/undo';
import s from '../studio.module.css';
import { ErrorBar } from '../ui';
import { SkeletonList } from '@/components/ui/Skeleton';
import { PlainButton } from '@/components/ui/PlainButton';

/**
 * A checklist inside a Notes project: the project's own tasks (the same rows the project page lists), added, ticked and removed here.
 * Every change is saved to the database before it shows, and a failed save says so.
 */
export function NotesChecklist({ projectId }: { projectId: string }) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [tasks, setTasks] = useState<TaskRow[] | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  // A read that failed is said: an unread list is not an empty one.
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    listTasks(projectId)
      .then((rows) => { if (alive) { setTasks(rows); setFailed(false); } })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [projectId, attempt]);

  const add = async () => {
    const title = text.trim();
    if (!title || busy) return;
    setBusy(true);
    try {
      const row = await addTask(projectId, title);
      setTasks((p) => [...(p ?? []), row]);
      setText('');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not add that', 'error');
    } finally { setBusy(false); }
  };
  const toggle = async (t: TaskRow) => {
    try {
      await updateTask(t.id, { completed: !t.completed });
      setTasks((p) => (p ?? []).map((x) => (x.id === t.id ? { ...x, completed: !t.completed } : x)));
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not save that', 'error'); }
  };
  const remove = async (t: TaskRow) => {
    if (!await confirm(`Delete “${t.title}”? Ctrl/⌘ Z brings it back.`)) return;
    const origin = undoOrigin();
    try {
      await deleteTask(t.id);
      setTasks((p) => (p ?? []).filter((x) => x.id !== t.id));
      pushUndo(`Deleted “${t.title}”`, async () => { const back = await restoreTask(projectId, t); setTasks((p) => [...(p ?? []), back]); }, origin, undefined, async () => { await deleteTask(t.id); setTasks((p) => (p ?? []).filter((x) => x.id !== t.id)); });
    } catch (e) { toast(e instanceof Error ? e.message : 'Could not delete that', 'error'); }
  };

  const done = (tasks ?? []).filter((t) => t.completed).length;
  return (
    <div className={s.panel} aria-labelledby="notes-checklist-title">
      <div className={s.panelTitle} id="notes-checklist-title"><CheckSquare size={14} /> Checklist{tasks && tasks.length ? ` · ${done} of ${tasks.length}` : ''}</div>
      <div className={s.stack} style={{ gap: 8 }}>
        {failed && <ErrorBar message="Could not read the checklist." onRetry={() => setAttempt((n) => n + 1)} />}
        {tasks === null ? !failed && <SkeletonList label="Loading the list" rows={3} height={36} /> : tasks.length === 0 ? <p className={s.hint}>Nothing on the list yet.</p> : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {tasks.map((t) => (
              <li key={t.id} className={s.row} style={{ justifyContent: 'space-between', gap: 8 }}>
                <span style={{ display: 'flex', alignItems: 'center', fontSize: 13, flex: 1, minWidth: 0 }}>
                  <DiscSwitch compact hideState label={t.title} on={t.completed} onChange={() => void toggle(t)}
                    text={<span style={{ textDecoration: t.completed ? 'line-through' : 'none', color: t.completed ? 'var(--fg-muted)' : 'var(--fg)' }}>{t.title}</span>} />
                </span>
                <Button type="button" aria-label={`Delete ${t.title}`} onClick={() => void remove(t)} variant="ghost" size="sm"><Trash2 size={14} aria-hidden /></Button>
              </li>
            ))}
          </ul>
        )}
        <div className={s.row} style={{ gap: 8 }}>
          <input aria-label="New checklist item" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} placeholder="Add an item"
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void add(); } }}
            style={{ flex: 1, minWidth: 0, background: 'var(--bg)', color: 'var(--fg)', border: '1px solid rgba(var(--ink-rgb), 0.12)', borderRadius: 4, padding: '8px 10px', fontSize: 13 }} />
          <PlainButton type="button" onClick={() => void add()} disabled={busy || !text.trim()}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 14px', borderRadius: 4, border: 'none', background: 'var(--accent)', color: 'var(--on-accent)', fontSize: 13, cursor: 'pointer' }}>
            <Plus size={14} aria-hidden /> Add
          </PlainButton>
        </div>
      </div>
    </div>
  );
}
