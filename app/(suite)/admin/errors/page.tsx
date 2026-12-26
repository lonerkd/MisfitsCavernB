'use client';

// Admin › Errors: what broke for people, newest first, grouped by message and
// page, from the suite's own log (public.client_errors — the app reports every
// crash screen and uncaught error itself). Kept 30 days.

import React, { useMemo, useState } from 'react';
import { RotateCw, Trash2 } from 'lucide-react';
import { clearClientErrors, listClientErrors } from '@/lib/supabase/client-errors';
import { useToast } from '@/components/ui/Toast';
import { useLoad } from '@/lib/hooks/useLoad';
import { useConfirm } from '@/components/ui/Confirm';
import type { Tables } from '@/lib/supabase/database.types';
import { redactPath, redactStack } from '@/lib/errors/redactStack';
import { SkeletonList } from '@/components/ui/Skeleton';
import { useLoadingHold } from '@/components/ui/useLoadingHold';
import { IconButton } from '@/components/ui/IconButton';

type Row = Tables<'client_errors'>;
type Range = 1 | 7 | 30;
interface Group { key: string; message: string; path: string | null; kinds: Set<string>; count: number; users: Set<string>; last: string; first: string; sample: Row; ids: number[] }

const mono: React.CSSProperties = { fontFamily: 'var(--mono)', fontSize: 11 };

function ago(iso: string) {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 60) return `${Math.max(1, m)} min ago`;
  const h = Math.round(m / 60);
  return h < 48 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
}

export default function AdminErrorsPage() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [range, setRange] = useState<Range>(7);
  const { data, error: loadError, reload: load } = useLoad(String(range), async () => {
    const since = new Date(Date.now() - range * 86_400_000).toISOString();
    return listClientErrors(since);
  });
  const waiting = useLoadingHold(!data && !loadError);
  const rows = waiting ? null : data ?? null;
  const error = loadError ? (loadError as { message?: string }).message ?? 'Could not load errors. Reload the page to try again.' : null;

  const groups = useMemo(() => {
    const map = new Map<string, Group>();
    for (const raw of rows ?? []) {
      // Rows kept from before reports were redacted are shown redacted too.
      const r = { ...raw, message: redactStack(raw.message), path: raw.path && redactPath(raw.path) };
      const key = `${r.message}|${r.path ?? ''}`;
      const g = map.get(key) ?? { key, message: r.message, path: r.path, kinds: new Set<string>(), count: 0, users: new Set<string>(), last: r.created_at, first: r.created_at, sample: r, ids: [] };
      g.count++; g.kinds.add(r.kind); g.ids.push(r.id); g.first = r.created_at;
      if (r.user_id) g.users.add(r.user_id);
      map.set(key, g);
    }
    return [...map.values()].sort((a, b) => b.last.localeCompare(a.last));
  }, [rows]);

  const clear = async (g: Group) => {
    if (!(await confirm({ title: 'Clear this error?', message: `Removes its ${g.count} report${g.count === 1 ? '' : 's'} from the log. Do it once it's fixed.`, confirmLabel: 'Clear' }))) return;
    try { await clearClientErrors(g.ids); }
    catch (e) { toast((e as { message?: string })?.message || 'Could not clear it. Try again.', 'error'); return; }
    toast('Cleared', 'success');
    load();
  };

  return (
    <>
      <p style={{ color: 'var(--fg-muted)', margin: '0 0 16px', maxWidth: '60ch' }}>
        Crashes and uncaught errors people hit, reported by the app itself. Grouped by message and page; kept 30 days.
      </p>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 20, flexWrap: 'wrap' }}>
        <div role="group" aria-label="Period" style={{ display: 'flex', gap: 6 }}>
          {([1, 7, 30] as Range[]).map((d) => (
            <button key={d} type="button" aria-pressed={range === d} onClick={() => setRange(d)}
              style={{ ...mono, minHeight: 36, padding: '6px 12px', borderRadius: 8, cursor: 'pointer', border: `1px solid ${range === d ? 'var(--accent)' : 'rgba(var(--ink-rgb), 0.12)'}`, background: range === d ? 'var(--accent-dim)' : 'transparent', color: range === d ? 'var(--fg)' : 'var(--fg-muted)' }}>
              {d === 1 ? 'Last day' : `Last ${d} days`}
            </button>
          ))}
        </div>
        <button type="button" onClick={load} style={{ ...mono, minHeight: 36, padding: '6px 12px', borderRadius: 8, border: '1px solid rgba(var(--ink-rgb), 0.12)', background: 'transparent', color: 'var(--fg-muted)', display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
          <RotateCw size={12} aria-hidden /> Refresh
        </button>
        {rows && <span style={{ ...mono, color: 'var(--fg-dim)', marginLeft: 'auto' }}>{rows.length} report{rows.length === 1 ? '' : 's'} · {groups.length} distinct</span>}
      </div>

      {error && <div role="alert" style={{ ...mono, color: 'var(--danger)', marginBottom: 16 }}>{error}</div>}
      {rows === null && !error && <SkeletonList label="Loading error reports" rows={4} height={56} />}
      {rows && groups.length === 0 && (
        <div style={{ padding: 32, border: '1px dashed rgba(var(--ink-rgb), 0.12)', borderRadius: 14, textAlign: 'center', ...mono, color: 'var(--fg-muted)' }}>
          Nothing reported in this period.
        </div>
      )}

      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }} aria-label="Errors">
        {groups.map((g) => (
          <li key={g.key} style={{ border: '1px solid rgba(var(--ink-rgb), 0.08)', borderRadius: 14, padding: '12px 16px', background: 'var(--sunken)' }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span style={{ ...mono, minWidth: 44, textAlign: 'center', padding: '4px 8px', borderRadius: 8, background: 'var(--fill)', color: 'var(--fg-strong)' }} aria-label={`${g.count} reports`}>×{g.count}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 13, color: 'var(--fg-strong)', overflowWrap: 'anywhere' }}>{g.message}</div>
                <div style={{ ...mono, color: 'var(--fg-dim)', marginTop: 6, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                  <span>{g.path ?? '—'}</span>
                  <span>{[...g.kinds].join(', ')}</span>
                  <span>{g.users.size} signed-in {g.users.size === 1 ? 'person' : 'people'}</span>
                  <span>last {ago(g.last)}</span>
                  {g.sample.release && <span>build {g.sample.release}</span>}
                </div>
                {(g.sample.stack || g.sample.digest || g.sample.user_agent) && (
                  <details style={{ marginTop: 8 }}>
                    <summary style={{ ...mono, color: 'var(--fg-muted)', cursor: 'pointer' }}>Details</summary>
                    {g.sample.digest && <div style={{ ...mono, marginTop: 6 }}>Digest: {g.sample.digest}</div>}
                    {g.sample.user_agent && <div style={{ ...mono, marginTop: 6, color: 'var(--fg-dim)' }}>{g.sample.user_agent}</div>}
                    {g.sample.stack && <pre style={{ marginTop: 8, padding: 12, borderRadius: 8, background: 'var(--bg)', fontSize: 11, lineHeight: 1.5, overflowX: 'auto', whiteSpace: 'pre', color: 'var(--fg-muted)' }}>{redactStack(g.sample.stack)}</pre>}
                  </details>
                )}
              </div>
              <IconButton label={`Clear: ${g.message.slice(0, 60)}`} title="Clear once fixed" size="md" tone="outline" onClick={() => void clear(g)}>
                <Trash2 size={14} aria-hidden />
              </IconButton>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
