'use client';

// The Changes page's "Waiting for review" section (BACKLOG 3.88 slice 12; build pack 10-13, 3.3): sandboxes someone
// submitted (an agent's for the person it works for, or a crew member's draft), each opened to its changes in plain
// sentences, with Apply and Turn down. Shared drafts that are not submitted are listed read-only. It reads and decides
// through the product API (/api/v1/projects/{id}/sandboxes, /api/v1/sandboxes/{sid}); the page mounts it only for
// people who shape the project, and the API lists nothing to anyone else.
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Textarea } from '@/components/ui/Textarea';
import { useToast } from '@/components/ui/Toast';
import { reviewNames, type ReviewNames } from '@/lib/supabase/review-names';
import { shootDaysWithSentSheets } from '@/lib/supabase/sent-call-sheets';
import {
  changeSentence, conflictFields, conflictWhy, countLine, fieldMoves, madeBy, reviewGroups, type ReviewChange, type ReviewSandbox,
} from '@/lib/changes/review';
import { ago } from '@/lib/pocket/places';

type Load = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready' };
interface Opened { changes: ReviewChange[] | null; failed: boolean; sent?: ReadonlySet<string> }

const heading = { fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', margin: '0 0 8px' } as const;
const quiet = { fontSize: 12, color: 'var(--fg-muted)' } as const;

async function api<T>(path: string, init?: RequestInit): Promise<{ status: number; body: T | null }> {
  const res = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) as T : null };
}

async function readList(projectId: string): Promise<ReviewSandbox[]> {
  const out: ReviewSandbox[] = [];
  for (const state of ['in_review', 'open']) {
    let cursor: string | null = null;
    for (let page = 0; page < 10; page += 1) {
      const more: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : '';
      const r: { status: number; body: { items: ReviewSandbox[]; next: string | null } | null } =
        await api(`/api/v1/projects/${encodeURIComponent(projectId)}/sandboxes?state=${state}&limit=50${more}`);
      if (r.status === 403 || r.status === 404) return [];
      if (r.status !== 200 || !r.body) throw new Error(`sandboxes ${r.status}`);
      out.push(...r.body.items);
      cursor = r.body.next;
      if (!cursor) break;
    }
  }
  return out;
}

export function ReviewSection({ projectId, me, onApplied }: { projectId: string; me: string | null; onApplied: () => void }) {
  const { toast } = useToast();
  const [state, setState] = useState<Load>({ kind: 'loading' });
  const [items, setItems] = useState<ReviewSandbox[]>([]);
  const [names, setNames] = useState<ReviewNames>({ people: new Map(), agents: new Map() });
  const [opened, setOpened] = useState<Record<string, Opened>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const list = await readList(projectId);
        if (!alive) return;
        setItems(list);
        setState({ kind: 'ready' });
        const n = await reviewNames(projectId, list.map((x) => x.owner_id), list.some((x) => x.agent_id)).catch(() => null);
        if (alive && n) setNames(n);
      } catch {
        if (alive) setState({ kind: 'failed' });
      }
    })();
    return () => { alive = false; };
  }, [projectId, attempt]);

  const open = useCallback(async (sid: string) => {
    if (opened[sid]?.changes) { setOpened((o) => { const next = { ...o }; delete next[sid]; return next; }); return; }
    setOpened((o) => ({ ...o, [sid]: { changes: null, failed: false } }));
    const r = await api<{ changes: ReviewChange[] }>(`/api/v1/sandboxes/${encodeURIComponent(sid)}`).catch(() => ({ status: 0, body: null }));
    if (r.status !== 200 || !r.body) { setOpened((o) => ({ ...o, [sid]: { changes: null, failed: true } })); return; }
    const changes = r.body.changes;
    // A drafted date change to a day whose call sheet is already out moves the date on that sheet too: say so.
    const days = changes.filter((c) => c.table === 'shoot_days' && c.op === 'update').map((c) => c.row_id);
    const sent = await shootDaysWithSentSheets(projectId, days).catch(() => new Set<string>());
    setOpened((o) => ({ ...o, [sid]: { changes, failed: false, sent } }));
  }, [opened, projectId]);

  const decide = async (sid: string, decision: 'apply' | 'reject') => {
    setBusy(sid);
    try {
      const body = decision === 'reject' && note.trim() ? { decision, note: note.trim() } : { decision };
      const r = await api<{ applied?: unknown[]; error?: { details?: { conflicts?: unknown[] } } }>(`/api/v1/sandboxes/${encodeURIComponent(sid)}/decide`, { method: 'POST', body: JSON.stringify(body) });
      if (r.status === 409) {
        toast('Someone changed these since. Look at the marked fields.', 'error');
        const again = await api<{ changes: ReviewChange[] }>(`/api/v1/sandboxes/${encodeURIComponent(sid)}`).catch(() => ({ status: 0, body: null }));
        if (again.status === 200 && again.body) setOpened((o) => ({ ...o, [sid]: { changes: again.body!.changes, failed: false } }));
        return;
      }
      if (r.status === 403 || r.status === 404) {
        toast('Someone already decided this one.', 'info');
        setItems((list) => list.filter((x) => x.id !== sid));
        return;
      }
      if (r.status !== 200) { toast(decision === 'apply' ? 'Couldn’t apply these changes. Try again.' : 'Couldn’t turn this down. Try again.', 'error'); return; }
      if (decision === 'apply') {
        const n = r.body?.applied?.length ?? 0;
        toast(`Applied ${n} change${n === 1 ? '' : 's'}`, 'success');
        onApplied();
      } else {
        toast('Turned down.', 'success');
      }
      setItems((list) => list.filter((s) => s.id !== sid));
      setNoteFor(null);
      setNote('');
    } catch {
      toast('Couldn’t reach the project. Check your connection and try again.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const { waiting, drafts } = reviewGroups(items, me);
  const now = new Date();

  const row = (s: ReviewSandbox, canDecide: boolean) => {
    const o = opened[s.id];
    return (
      <li key={s.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Card size="sm" onClick={() => void open(s.id)} selected={!!o?.changes} aria-pressed={!!o?.changes}
          style={{ display: 'flex', justifyContent: 'space-between', gap: 12, width: '100%', textAlign: 'left' }}>
          <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            <span style={{ fontSize: 14, color: 'var(--fg)' }}>{s.name}</span>
            <span style={{ ...quiet, display: 'block' }}>{madeBy(s, names.people, names.agents)} · {countLine(s.counts)}</span>
          </span>
          {s.submitted_at && <time dateTime={s.submitted_at} style={{ ...quiet, flex: 'none' }}>{ago(s.submitted_at, now)}</time>}
        </Card>
        {o && !o.changes && !o.failed && <p style={{ ...quiet, margin: 0 }}>Reading the changes…</p>}
        {o?.failed && <p role="alert" style={{ ...quiet, margin: 0 }}>Couldn’t read these changes. Open it again.</p>}
        {o?.changes && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '0 4px 8px' }}>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              {o.changes.map((c) => {
                const moves = fieldMoves(c, c.row_scoped === true);
                const marks = c.status === 'conflict' ? conflictFields(c) : [];
                const why = c.status === 'conflict' ? conflictWhy(c) : null;
                return (
                  <li key={c.id} data-status={c.status} style={{ fontSize: 13, color: 'var(--fg)', paddingLeft: 10, borderLeft: `2px solid ${c.status === 'conflict' ? 'var(--warn)' : 'var(--hairline)'}` }}>
                    {changeSentence(c)}
                    {moves.map((m) => (
                      <span key={m.field} style={{ ...quiet, display: 'block' }}>{m.hidden ? m.field : `${m.field}: ${m.before ?? 'empty'} → ${m.after ?? 'empty'}`}</span>
                    ))}
                    {marks.map((m) => (
                      <span key={m.field} style={{ ...quiet, display: 'block', color: 'var(--warn)' }}>
                        {m.field}: read as {m.base ?? 'empty'}, now {m.now ?? 'empty'}, proposed {m.yours ?? 'empty'}
                      </span>
                    ))}
                    {why && <span style={{ ...quiet, display: 'block', color: 'var(--warn)' }}>{why}</span>}
                    {c.table === 'shoot_days' && c.op === 'update' && o.sent?.has(c.row_id) && (
                      <span style={{ ...quiet, display: 'block', color: 'var(--warn)' }}>This day has a sent call sheet. Applying changes the date on it for everyone who has it.</span>
                    )}
                  </li>
                );
              })}
            </ul>
            {canDecide && (noteFor === s.id ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Textarea label="Why (optional)" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <Button size="sm" variant="danger" isLoading={busy === s.id} onClick={() => void decide(s.id, 'reject')}>Turn down</Button>
                  <Button size="sm" variant="quiet" onClick={() => { setNoteFor(null); setNote(''); }}>Keep it</Button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Button size="sm" isLoading={busy === s.id} onClick={() => void decide(s.id, 'apply')}>Apply</Button>
                <Button size="sm" variant="quiet" disabled={busy === s.id} onClick={() => { setNoteFor(s.id); setNote(''); }}>Turn down</Button>
              </div>
            ))}
          </div>
        )}
      </li>
    );
  };

  return (
    <section aria-label="Waiting for review" data-testid="review-section" style={{ marginBottom: 24 }}>
      <h2 style={heading}>Waiting for review</h2>
      {state.kind === 'loading' && <p style={quiet}>Reading what is waiting…</p>}
      {state.kind === 'failed' && (
        <p role="alert" style={{ ...quiet, display: 'flex', alignItems: 'center', gap: 8 }}>
          Couldn’t read what is waiting for review. <Button size="sm" variant="quiet" onClick={() => { setState({ kind: 'loading' }); setAttempt((n) => n + 1); }}>Retry</Button>
        </p>
      )}
      {state.kind === 'ready' && !waiting.length && <p style={{ ...quiet, margin: 0 }}>Nothing waiting for review.</p>}
      {state.kind === 'ready' && waiting.length > 0 && (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>{waiting.map((s) => row(s, true))}</ul>
      )}
      {state.kind === 'ready' && drafts.length > 0 && (
        <>
          <h2 style={{ ...heading, margin: '16px 0 8px' }}>Shared drafts</h2>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>{drafts.map((s) => row(s, false))}</ul>
        </>
      )}
    </section>
  );
}
