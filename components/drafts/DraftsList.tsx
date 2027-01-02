'use client';

// The Drafts page's lists (BACKLOG 3.88 slice 17): your drafts, your agents' drafts (read-only, with Delete) and, for
// people who shape the project, others' drafts shared with you (read-only). Each row is the whole card: it opens the
// draft in place. First run explains what a draft is and starts one.
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { listDrafts, registry, startDraft, type DraftItem, type RegistryTable } from '@/lib/drafts/api';
import { countWords, expiryWords, groupDrafts, stateWords } from '@/lib/drafts/groups';
import { DraftView, refusalWords } from './DraftView';

const heading = { fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', margin: '0 0 8px' } as const;
const quiet = { fontSize: 12, color: 'var(--fg-muted)' } as const;

type Load = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; items: DraftItem[]; tables: RegistryTable[] };

export function DraftsList({ projectId, me }: { projectId: string; me: string | null }) {
  const { toast } = useToast();
  const [state, setState] = useState<Load>({ kind: 'loading' });
  const [open, setOpen] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);

  const [attempt, setAttempt] = useState(0);
  const load = useCallback(() => setAttempt((n) => n + 1), []);
  useEffect(() => {
    let alive = true;
    Promise.all([listDrafts(projectId), registry(projectId)])
      .then(([items, reg]) => { if (alive) setState({ kind: 'ready', items, tables: reg.tables }); })
      .catch(() => { if (alive) setState({ kind: 'failed' }); });
    return () => { alive = false; };
  }, [projectId, attempt]);

  if (state.kind === 'loading') return <p style={quiet}>Reading your drafts…</p>;
  if (state.kind === 'failed') return (
    <p role="alert" style={{ ...quiet, display: 'flex', gap: 8, alignItems: 'center' }}>
      Couldn’t read your drafts. <Button size="sm" variant="quiet" onClick={() => { setState({ kind: 'loading' }); load(); }}>Retry</Button>
    </p>
  );

  const g = groupDrafts(state.items, me);
  const tools = [...new Set(state.tables.map((t) => t.tool))];

  const start = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const made = await startDraft(projectId, name.trim() || 'My draft', tools);
      setName('');
      load();
      setOpen(made.id);
    } catch (e) {
      toast(refusalWords(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const row = (s: DraftItem) => (
    <li key={s.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <Card size="sm" onClick={() => setOpen(open === s.id ? null : s.id)} selected={open === s.id} aria-pressed={open === s.id}
        style={{ display: 'flex', justifyContent: 'space-between', gap: 12, width: '100%', textAlign: 'left' }}>
        <span style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          <span style={{ fontSize: 14, color: 'var(--fg)' }}>{s.name}</span>
          <span style={{ ...quiet, display: 'block' }}>{countWords(s.counts)} · {stateWords(s)}</span>
          {s.state === 'open' && <span style={{ ...quiet, display: 'block' }}>{expiryWords(s.expires_at)}</span>}
        </span>
      </Card>
      {open === s.id && <DraftView projectId={projectId} draft={s} me={me} tables={state.tables} onChanged={load} />}
    </li>
  );
  const list = (items: DraftItem[]) => <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>{items.map(row)}</ul>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {g.firstRun && (
        <p style={{ margin: 0, fontSize: 14, color: 'var(--fg)' }}>
          A draft keeps changes to this project to yourself until you share it or send it for review.
        </p>
      )}
      <section aria-label="Your drafts">
        <h2 style={heading}>Your drafts</h2>
        {g.mine.length ? list(g.mine) : <p style={{ ...quiet, margin: '0 0 8px' }}>No drafts open.</p>}
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap', marginTop: 8 }}>
          <div style={{ flex: '1 1 200px', minWidth: 0 }}><Input label="Name" placeholder="My draft" value={name} onChange={(e) => setName(e.target.value)} size="sm" maxLength={80} /></div>
          <Button size="sm" onClick={() => void start()} isLoading={busy}>Start a draft</Button>
        </div>
      </section>
      {g.agents.length > 0 && (
        <section aria-label="Your agents’ drafts">
          <h2 style={heading}>Your agents’ drafts</h2>
          {list(g.agents)}
        </section>
      )}
      {g.shared.length > 0 && (
        <section aria-label="Shared with you">
          <h2 style={heading}>Shared with you</h2>
          {list(g.shared)}
        </section>
      )}
    </div>
  );
}
