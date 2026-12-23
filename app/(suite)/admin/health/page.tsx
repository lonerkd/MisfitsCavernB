'use client';

import { useLoad } from '@/lib/hooks/useLoad';
import { getPlatformUsage } from '@/lib/supabase/usage';
import { FREE_PLAN, formatBytes, gauge } from '@/lib/admin/plan-limits';
import { SkeletonList } from '@/components/ui/Skeleton';
import { useLoadingHold } from '@/components/ui/useLoadingHold';

const COLOR = { ok: 'var(--accent)', warn: 'var(--warn)', over: 'var(--danger)' } as const;

function Meter({ label, used, limit, show }: { label: string; used: number; limit: number; show: (n: number) => string }) {
  const g = gauge(used, limit);
  return (
    <div style={{ padding: 16, borderRadius: 8, border: '1px solid rgba(var(--ink-rgb), 0.1)' }}>
      <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', marginBottom: 6 }}>{label}</div>
      <div style={{ fontFamily: 'var(--display)', fontSize: 'var(--display-4)', fontWeight: 800 }}>{show(used)} <span style={{ fontSize: 12, fontWeight: 400, color: 'var(--fg-muted)' }}>of {show(limit)}</span></div>
      <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(g.fraction * 100))} style={{ marginTop: 8, height: 8, borderRadius: 4, background: 'rgba(var(--ink-rgb), 0.08)', overflow: 'hidden' }}>
        <div style={{ width: `${Math.min(100, g.fraction * 100)}%`, height: '100%', background: COLOR[g.level] }} />
      </div>
      <div style={{ marginTop: 4, fontSize: 12, color: 'var(--fg-muted)' }}>{Math.round(g.fraction * 100)}% of the free plan{g.level === 'over' ? ' — over' : g.level === 'warn' ? ' — close' : ''}</div>
    </div>
  );
}

export default function AdminHealthPage() {
  const { data, loading, error } = useLoad('admin-health', getPlatformUsage);
  const waiting = useLoadingHold(loading);
  return (
    <>
      <p style={{ color: 'var(--fg-muted)', margin: '0 0 24px', maxWidth: '60ch' }}>What the database can say about its own size, set against the Supabase free plan, so trimming or moving to Pro is decided on figures.</p>
      {waiting ? <SkeletonList label="Loading usage" rows={3} height={64} /> : error || !data ? (
        <div role="alert" style={{ color: 'var(--danger)' }}>Could not load usage.</div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16, marginBottom: 24 }}>
            <Meter label="Database size" used={data.database_bytes} limit={FREE_PLAN.databaseBytes} show={formatBytes} />
            <Meter label="File storage" used={data.storage_bytes} limit={FREE_PLAN.storageBytes} show={formatBytes} />
            <Meter label="Accounts (monthly active limit)" used={data.users} limit={FREE_PLAN.monthlyActiveUsers} show={(n) => n.toLocaleString()} />
          </div>
          <h2 style={{ fontFamily: 'var(--display)', fontSize: '1.1rem', margin: '0 0 8px' }}>Largest tables</h2>
          <ul style={{ margin: '0 0 24px', paddingLeft: 16, display: 'grid', gap: 2, fontSize: 13 }}>
            {data.largest_tables.map((t) => <li key={t.name}><code>{t.name}</code> · {formatBytes(t.bytes)}</li>)}
          </ul>
          <div role="note" style={{ padding: 16, borderRadius: 8, border: '1px dashed rgba(var(--ink-rgb), 0.2)', fontSize: 13, color: 'var(--fg-muted)', maxWidth: '70ch' }}>
            <strong>Egress and Realtime are not shown.</strong> Supabase meters them outside the database; reading them needs a management token held on the server, and whether admin holds one in the product is the owner’s call (see the backlog, 3.58 A3). Until then the dashboard’s Organization › Usage page is where those two lines live.
          </div>
        </>
      )}
    </>
  );
}
