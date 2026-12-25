'use client';

import { useLoad } from '@/lib/hooks/useLoad';
import { getPlatformUsage } from '@/lib/supabase/usage';
import { FREE_PLAN, formatBytes, gauge } from '@/lib/admin/plan-limits';
import { SkeletonList } from '@/components/ui/Skeleton';
import { useLoadingHold } from '@/components/ui/useLoadingHold';
import h from './health.module.css';

const COLOR = { ok: 'var(--accent)', warn: 'var(--warn)', over: 'var(--danger)' } as const;

function Meter({ label, used, limit, show }: { label: string; used: number; limit: number; show: (n: number) => string }) {
  const g = gauge(used, limit);
  return (
    <div className={h.box}>
      <div className={h.label}>{label}</div>
      <div className={h.figure}>{show(used)} <span className={h.limit}>of {show(limit)}</span></div>
      <div role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(g.fraction * 100))} className={h.track}>
        <div className={h.fill} style={{ width: `${Math.min(100, g.fraction * 100)}%`, background: COLOR[g.level] }} />
      </div>
      <div className={h.share}>{Math.round(g.fraction * 100)}% of the free plan{g.level === 'over' ? ' — over' : g.level === 'warn' ? ' — close' : ''}</div>
    </div>
  );
}

export default function AdminHealthPage() {
  const { data, loading, error } = useLoad('admin-health', getPlatformUsage);
  const waiting = useLoadingHold(loading);
  return (
    <>
      <p className={h.intro}>What the database can say about its own size, set against the Supabase free plan, so trimming or moving to Pro is decided on figures.</p>
      {waiting ? <SkeletonList label="Loading usage" rows={3} height={64} /> : error || !data ? (
        <div role="alert" className={h.failed}>Could not load usage.</div>
      ) : (
        <>
          <div className={h.meters}>
            <Meter label="Database size" used={data.database_bytes} limit={FREE_PLAN.databaseBytes} show={formatBytes} />
            <Meter label="File storage" used={data.storage_bytes} limit={FREE_PLAN.storageBytes} show={formatBytes} />
            <Meter label="Accounts (monthly active limit)" used={data.users} limit={FREE_PLAN.monthlyActiveUsers} show={(n) => n.toLocaleString()} />
          </div>
          <h2 className={h.heading}>Largest tables</h2>
          <ul className={h.tables}>
            {data.largest_tables.map((t) => <li key={t.name}><code>{t.name}</code> · {formatBytes(t.bytes)}</li>)}
          </ul>
          <div role="note" className={h.note}>
            <strong>Egress and Realtime are not shown.</strong> Supabase meters them outside the database; reading them needs a management token held on the server, and whether admin holds one in the product is the owner’s call (see the backlog, 3.58 A3). Until then the dashboard’s Organization › Usage page is where those two lines live.
          </div>
        </>
      )}
    </>
  );
}
