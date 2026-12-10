'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { getPlatformStats } from '@/lib/supabase/stats';
import { useLoad } from '@/lib/hooks/useLoad';
import { cached } from '@/lib/hooks/ttlCache';
import { ProtectedPage } from '@/lib/os';
import { ArrowLeft, TrendingUp, Users, Zap, Clock } from 'lucide-react';

interface Analytics {
  totalUsers: number;
  activeUsers: number;
  totalProjects: number;
  completedProjects: number;
  totalScripts: number;
  totalJobs: number;
  avgProjectDuration: number | null;
}

const EMPTY: Analytics = {
  totalUsers: 0,
  activeUsers: 0,
  totalProjects: 0,
  completedProjects: 0,
  totalScripts: 0,
  totalJobs: 0,
  avgProjectDuration: null,
};

type Range = 'week' | 'month' | 'year';

/** Switching back to a range inside this window reuses the answers instead of calling the RPCs again. */
const CACHE_MS = 5 * 60 * 1000;

function rangeStart(range: Range): Date {
  const d = new Date();
  if (range === 'week') d.setDate(d.getDate() - 7);
  else if (range === 'month') d.setMonth(d.getMonth() - 1);
  else d.setFullYear(d.getFullYear() - 1);
  return d;
}

/** A figure, or a block of its size while it loads. */
function Figure({ loading, children, width, height }: { loading: boolean; children: React.ReactNode; width: number; height: string }) {
  if (!loading) return <>{children}</>;
  return <span className="skeleton" role="presentation" style={{ display: 'inline-block', width, height, verticalAlign: 'middle' }} />;
}

export default function AdminAnalyticsPage() {
  const [timeRange, setTimeRange] = useState<Range>('month');

  const { data, loading, error } = useLoad(timeRange, async (): Promise<Analytics> => {
    const [platformStats, row] = await Promise.all([
      cached('admin-analytics:platform', CACHE_MS, getPlatformStats),
      cached(`admin-analytics:${timeRange}`, CACHE_MS, async () => {
        const { data: rows, error: e } = await supabase.rpc('admin_platform_analytics', { p_since: rangeStart(timeRange).toISOString() });
        if (e) throw e;
        return rows?.[0] ?? null;
      }),
    ]);
    return {
      totalUsers: platformStats.users,
      activeUsers: Number(row?.active_users ?? 0),
      totalProjects: platformStats.projects,
      completedProjects: Number(row?.completed_projects ?? 0),
      totalScripts: platformStats.scripts,
      totalJobs: platformStats.jobs,
      avgProjectDuration: row?.avg_project_days ?? null,
    };
  });
  const analytics = data ?? EMPTY;
  const loadError = error ? (error as { message?: string }).message || 'Could not load analytics' : null;

  return (
    <ProtectedPage require="admin">
      <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--fg)' }}>
        <header style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: '100%',
          height: 60,
          background: 'var(--surface)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid rgba(var(--ink-rgb), 0.04)',
          padding: '0 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          zIndex: 100,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <Link href="/admin" aria-label="Back to admin" style={{ color: 'var(--fg)', textDecoration: 'none' }}>
              <ArrowLeft size={20} />
            </Link>
            <h1 style={{ fontFamily: 'var(--display)', fontSize: '1.2rem', letterSpacing: '-0.02em', margin: 0 }}>
              ANALYTICS
            </h1>
          </div>
          <Link href="/" style={{ color: 'var(--fg-muted)', textDecoration: 'none', fontSize: 11 }}>
            ← BACK TO COMMUNITY
          </Link>
        </header>

        <div style={{ marginTop: 60, padding: '40px 24px', maxWidth: 'var(--w-content)', margin: '60px auto 0' }}>
          {loadError && <div role="alert" style={{ color: 'var(--danger)', fontFamily: 'var(--mono)', fontSize: 11, marginBottom: 16 }}>⚠ {loadError}</div>}
          <div style={{ display: 'flex', gap: 24, marginBottom: 40, borderBottom: '1px solid var(--line)', paddingBottom: 16 }}>
            <Link
              href="/admin"
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                color: 'var(--fg-muted)',
                textDecoration: 'none',
              }}
            >
              DASHBOARD
            </Link>
            <Link
              href="/admin/users"
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                color: 'var(--fg-muted)',
                textDecoration: 'none',
              }}
            >
              USERS
            </Link>
            <span style={{
              fontFamily: 'var(--mono)',
              fontSize: 11,
              letterSpacing: 'var(--caps-track)',
              color: 'var(--accent)',
              borderBottom: '2px solid var(--accent)',
              paddingBottom: 8,
            }}>
              ANALYTICS
            </span>
            <Link
              href="/admin/audit-logs"
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                color: 'var(--fg-muted)',
                textDecoration: 'none',
              }}
            >
              AUDIT LOGS
            </Link>
          </div>

          <div style={{ marginBottom: 32, display: 'flex', gap: 12 }}>
            {(['week', 'month', 'year'] as const).map(range => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                style={{
                  padding: '8px 16px',
                  background: timeRange === range ? 'var(--accent)' : 'rgba(var(--ink-rgb), 0.05)',
                  color: timeRange === range ? 'var(--bg)' : 'var(--fg)',
                  border: timeRange === range ? 'none' : '1px solid rgba(var(--ink-rgb), 0.1)',
                  borderRadius: 4,
                  fontFamily: 'var(--mono)',
                  fontSize: 11,
                  letterSpacing: 'var(--caps-track)',
                  cursor: 'pointer',
                  textTransform: 'var(--caps)',
                }}
              >
                Last {range === 'week' ? 'Week' : range === 'month' ? 'Month' : 'Year'}
              </button>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 24, marginBottom: 40 }}>
            {[
              { label: 'Total Users', value: analytics.totalUsers, icon: Users },
              { label: `Active Users (${timeRange})`, value: analytics.activeUsers, icon: Zap },
              { label: 'Total Projects', value: analytics.totalProjects, icon: TrendingUp },
              { label: 'Completed', value: analytics.completedProjects, icon: Clock },
            ].map(stat => (
              <div
                key={stat.label}
                style={{
                  padding: 24,
                  background: 'rgba(var(--accent-rgb), 0.05)',
                  border: '1px solid rgba(var(--accent-rgb), 0.2)',
                  borderRadius: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <stat.icon size={16} style={{ color: 'var(--accent)' }} />
                  <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>
                    {stat.label}
                  </span>
                </div>
                <div style={{ fontSize: 'var(--display-3)', fontFamily: 'var(--display)', fontWeight: 800, color: 'var(--accent)' }}>
                  <Figure loading={loading} width={72} height="1.6rem">{stat.value}</Figure>
                </div>
              </div>
            ))}
          </div>

          <div style={{ padding: 24, background: 'rgba(var(--ink-rgb), 0.02)', border: '1px solid rgba(var(--ink-rgb), 0.08)', borderRadius: 8 }}>
            <h2 style={{ fontFamily: 'var(--display)', fontSize: '1.2rem', letterSpacing: '-0.02em', marginBottom: 16 }}>
              DETAILED METRICS
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
              {[
                { label: 'Total Scripts', value: analytics.totalScripts },
                { label: 'Total Jobs Posted', value: analytics.totalJobs },
                { label: 'Avg Project Duration', value: analytics.avgProjectDuration !== null ? `${analytics.avgProjectDuration} days` : '— (no completed project has both dates set)' },
                { label: 'Completion Rate', value: analytics.totalProjects > 0 ? `${Math.round((analytics.completedProjects / analytics.totalProjects) * 100)}%` : '—' },
              ].map(metric => (
                <div key={metric.label} style={{ padding: 16, background: 'rgba(var(--info-rgb), 0.05)', borderRadius: 4 }}>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 11, marginBottom: 8, color: 'var(--fg-dim)' }}>
                    {metric.label}
                  </div>
                  <div style={{ fontFamily: 'var(--display)', fontSize: 'var(--display-4)', fontWeight: 800 }}>
                    <Figure loading={loading} width={96} height="1.2rem">{metric.value}</Figure>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ marginTop: 24, padding: 16, background: 'rgba(var(--info-rgb), 0.05)', border: '1px solid rgba(var(--info-rgb), 0.2)', borderRadius: 4, fontSize: 11 }}>
            <p style={{ margin: 0, color: 'var(--fg-muted)' }}>
              Fetched on page load and whenever the time range above changes, and reused for up to 5 minutes when you switch back — not a live/streaming feed.
            </p>
          </div>
        </div>
      </div>
    </ProtectedPage>
  );
}
