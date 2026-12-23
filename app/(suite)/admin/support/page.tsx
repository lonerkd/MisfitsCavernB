'use client';

// /admin/support — the support queue: every case (RLS gives admins all of
// them), those needing an answer first. Answering moves a case to "waiting on
// them" and notifies the person; an admin can also set the status by hand.

import { Button } from '@/components/ui/Button';
import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useLoad } from '@/lib/hooks/useLoad';
import { listCases, setCaseStatus, CASE_STATUSES, ADMIN_STATUS_LABEL, type CaseStatus } from '@/lib/hub/support';
import { SupportMemberContext } from '@/components/admin/SupportMemberContext';
import { SupportThread } from '@/components/hub/SupportThread';
import { useToast } from '@/components/ui/Toast';
import { SteppedDisc } from '@/components/ui/DiscSwitch';
import { SkeletonList } from '@/components/ui/Skeleton';
import { useLoadingHold } from '@/components/ui/useLoadingHold';

const pill = (on: boolean): React.CSSProperties => ({
  padding: '6px 12px', borderRadius: 9999, fontSize: 13, cursor: 'pointer',
  border: `1px solid ${on ? 'var(--accent)' : 'rgba(var(--ink-rgb), 0.14)'}`,
  background: on ? 'rgba(var(--accent-rgb), 0.12)' : 'transparent', color: on ? 'var(--fg-strong)' : 'var(--fg-muted)',
});

export default function AdminSupportPage() {
  const { toast } = useToast();
  const loaded = useLoad('admin-support', listCases);
  // A notification links here with ?case=<id>.
  const [linked] = useState(() => (typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('case')));
  const [filter, setFilter] = useState<CaseStatus | 'all'>(linked ? 'all' : 'open');
  const [selected, setSelected] = useState<string | null>(linked);

  const cases = useMemo(() => (loaded.data ?? []).filter((c) => filter === 'all' || c.status === filter), [loaded.data, filter]);
  const current = (loaded.data ?? []).find((c) => c.id === selected) ?? null;

  const changeStatus = async (status: CaseStatus) => {
    if (!current) return;
    const error = await setCaseStatus(current.id, status);
    if (error) { toast(`Could not change the status: ${error}`, 'error'); return; }
    toast(`Marked “${ADMIN_STATUS_LABEL[status]}”`, 'success');
    loaded.reload();
  };

  const waiting = useLoadingHold(loaded.loading && !loaded.data);
  const state = loaded.error ? 'error' : waiting ? 'loading' : 'ready';

  return (
    <>
      <p style={{ color: 'var(--fg-muted)', margin: '0 0 20px', maxWidth: '60ch' }}>Cases people open from Help. Your answer notifies them (and pushes to their phone).</p>

      <div role="group" aria-label="Status" style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
        {([...CASE_STATUSES, 'all'] as const).map((s) => (
          <button key={s} type="button" aria-pressed={filter === s} onClick={() => setFilter(s)} style={pill(filter === s)}>
            {s === 'all' ? 'All' : ADMIN_STATUS_LABEL[s]}{s !== 'all' && loaded.data ? ` (${loaded.data.filter((c) => c.status === s).length})` : ''}
          </button>
        ))}
      </div>

      {state === 'loading' && <SkeletonList label="Loading support cases" rows={3} height={56} />}
      {state === 'error' && <p role="alert" style={{ color: 'var(--danger)' }}>Could not load the cases. <Button type="button" onClick={loaded.reload} variant="ghost" size="sm">Try again</Button></p>}
      {state === 'ready' && cases.length === 0 && <p style={{ color: 'var(--fg-muted)' }}>Nothing here.</p>}
      {state === 'ready' && cases.length > 0 && (
        <ul style={{ listStyle: 'none', margin: '0 0 24px', padding: 0, display: 'grid', gap: 8 }}>
          {cases.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => setSelected(c.id)} aria-current={selected === c.id} style={{ width: '100%', display: 'flex', gap: 12, alignItems: 'baseline', textAlign: 'left', padding: '10px 12px', borderRadius: 8, border: `1px solid ${selected === c.id ? 'var(--accent)' : 'rgba(var(--ink-rgb), 0.1)'}`, background: 'none', color: 'inherit', cursor: 'pointer' }}>
                <span style={{ flex: 1, color: 'var(--fg-strong)' }}>{c.subject}</span>
                <span style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{ADMIN_STATUS_LABEL[c.status]}</span>
                <span style={{ fontSize: 12, color: 'var(--fg-muted)' }}>{new Date(c.updated_at).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {current && (
        <section aria-label={`Case: ${current.subject}`} style={{ padding: 16, borderRadius: 14, border: '1px solid rgba(var(--ink-rgb), 0.12)', display: 'grid', gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>{current.subject}</h2>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--fg-muted)' }}>
            Opened {new Date(current.created_at).toLocaleString()}{current.page ? <> · from <code>{current.page}</code></> : null} · <Link href={`/crew/${current.opened_by}`} style={{ color: 'var(--accent)' }}>their profile</Link>
          </p>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>Status
            <SteppedDisc compact label="Status" value={current.status}
              options={CASE_STATUSES.map((st) => ({ value: st, label: ADMIN_STATUS_LABEL[st] }))}
              onChange={(st) => void changeStatus(st)} />
          </span>
          <SupportMemberContext key={`m-${current.opened_by}`} userId={current.opened_by} />
          <SupportThread key={current.id} kase={current} viewer="admin" onChange={loaded.reload} />
        </section>
      )}
    </>
  );
}
