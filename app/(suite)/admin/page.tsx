'use client';

// /admin — the overview: what is waiting on an admin, then the platform
// totals. The shell (layout) guards the screen and owns its heading and tabs.

import React, { useEffect } from 'react';
import { getPlatformStats } from '@/lib/supabase/stats';
import { getAdminQueues, errorTrend } from '@/lib/supabase/admin-queues';
import { useLoad } from '@/lib/hooks/useLoad';
import { Users, Activity } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { PillZone } from '@/components/island/PillZone';
import { usePillStage } from '@/lib/os/PillContext';
import { useRouter } from 'next/navigation';

const sectionTitle: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: 'var(--fg-muted)', margin: '0 0 16px' };

export default function AdminDashboard() {
  const router = useRouter();
  const { data, loading, error } = useLoad('stats', getPlatformStats);
  const queues = useLoad('admin-queues', getAdminQueues);
  useEffect(() => { if (error) console.error('Failed to load stats:', error); }, [error]);
  const stats = {
    totalUsers: data?.users ?? 0,
    totalProjects: data?.projects ?? 0,
    totalScripts: data?.scripts ?? 0,
    totalJobs: data?.jobs ?? 0,
  };

  // The place describes itself to the island: what is waiting on the admin, before any card is hovered.
  const waiting = queues.data ? (queues.data.openReports ?? 0) + (queues.data.supportWaiting ?? 0) + (queues.data.hubDrafts ?? 0) : null;
  usePillStage({ module: 'admin', title: 'Admin', fields: [{ label: 'Waiting', value: waiting == null ? '—' : `${waiting}` }] });

  return (
    <>
      <p style={{ color: 'var(--fg-muted)', margin: '0 0 24px', maxWidth: '60ch' }}>What is waiting on you, and how big the platform is.</p>

      <h2 style={sectionTitle}>Waiting on you</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 40 }}>
        {[
          { label: 'Open reports', value: queues.data?.openReports ?? null, href: '/admin/reports', sub: queues.data?.oldestReportDays ? `oldest waiting ${queues.data.oldestReportDays}d` : 'flagged content to settle' },
          { label: 'Support needs an answer', value: queues.data?.supportWaiting ?? null, href: '/admin/support', sub: queues.data?.oldestSupportDays ? `oldest waiting ${queues.data.oldestSupportDays}d` : 'member cases, oldest first' },
          { label: 'Errors, last 24 hours', value: queues.data?.errors24h ?? null, href: '/admin/errors', sub: errorTrend(queues.data?.errors24h ?? null, queues.data?.errorsPrev24h ?? null) },
          { label: 'Hub drafts', value: queues.data?.hubDrafts ?? null, href: '/admin/hub', sub: "What's new, not yet live" },
          { label: 'New sign-ups, 7 days', value: queues.data?.signups7d ?? null, href: '/admin/users', sub: 'accounts just created' },
        ].map(card => (
          <PillZone key={card.label} descriptor={{ module: 'admin', title: card.label, fields: [{ label: 'Waiting', value: card.value == null ? '—' : `${card.value}` }], actions: [{ id: `open-admin-${card.label}`, slot: 'open', label: `→ ${card.label}`, onClick: () => router.push(card.href) }] }}>
          <Card href={card.href}>
            <div
              aria-busy={queues.loading}
              style={{ fontSize: 'var(--display-4)', fontFamily: 'var(--display)', fontWeight: 800, color: card.value ? 'var(--accent)' : 'var(--fg)', minHeight: '2.2rem' }}
            >
              {queues.loading
                ? <Skeleton height="1.8rem" width={56} radius="xs" />
                : card.value ?? '—'}
            </div>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--fg)', marginTop: 8 }}>
              {card.label}
            </div>
            <div style={{ fontSize: 11, color: 'var(--fg-muted)', marginTop: 4 }}>
              {card.sub}
            </div>
          </Card>
          </PillZone>
        ))}
      </div>

      <h2 style={sectionTitle}>Platform totals</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 24, marginBottom: 40 }}>
        {[
          { label: 'Total users', value: stats.totalUsers, icon: Users },
          { label: 'Total projects', value: stats.totalProjects, icon: Activity },
          { label: 'Total scripts', value: stats.totalScripts, icon: Activity },
          { label: 'Total jobs', value: stats.totalJobs, icon: Activity },
        ].map(stat => (
          <Card key={stat.label}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <stat.icon size={16} style={{ color: 'var(--accent)' }} />
              <span style={{ fontSize: 12, color: 'var(--fg-muted)' }}>
                {stat.label}
              </span>
            </div>
            <div
              aria-busy={loading}
              style={{ fontSize: 'var(--display-3)', fontFamily: 'var(--display)', fontWeight: 800, color: 'var(--accent)', minHeight: '2.4rem' }}
            >
              {loading
                ? <Skeleton height="2rem" width={72} radius="xs" />
                : stat.value}
            </div>
          </Card>
        ))}
      </div>

      <h2 style={sectionTitle}>Quick actions</h2>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Button href="/admin/users">Manage users</Button>
        <Button href="/admin/analytics" variant="quiet">View analytics</Button>
      </div>
    </>
  );
}
