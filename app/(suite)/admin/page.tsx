'use client';

import React, { useEffect } from 'react';
import { supabase } from '@/lib/supabase/client';
import { getPlatformStats } from '@/lib/supabase/stats';
import { getAdminQueues } from '@/lib/supabase/admin-queues';
import { useLoad } from '@/lib/hooks/useLoad';
import { ProtectedPage } from '@/lib/os';
import { useCurrentUser } from '@/lib/os';
import { BarChart3, Users, Settings, Activity } from 'lucide-react';
import Link from 'next/link';

export default function AdminDashboard() {
  const { isAdmin } = useCurrentUser();
  const { data, loading, error } = useLoad('stats', getPlatformStats);
  const queues = useLoad('admin-queues', getAdminQueues);
  useEffect(() => { if (error) console.error('Failed to load stats:', error); }, [error]);
  const stats = {
    totalUsers: data?.users ?? 0,
    totalProjects: data?.projects ?? 0,
    totalScripts: data?.scripts ?? 0,
    totalJobs: data?.jobs ?? 0,
  };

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
            <BarChart3 size={20} style={{ color: 'var(--accent)' }} />
            <h1 style={{ fontFamily: 'var(--display)', fontSize: '1.2rem', letterSpacing: '-0.02em', margin: 0 }}>
              ADMIN PANEL
            </h1>
          </div>
          <Link href="/" style={{ color: 'var(--fg-muted)', textDecoration: 'none', fontSize: 11 }}>
            ← BACK TO COMMUNITY
          </Link>
        </header>

        <div style={{ marginTop: 60, padding: '40px 24px', maxWidth: 'var(--w-content)', margin: '60px auto 0' }}>
          <div style={{ display: 'flex', gap: 24, marginBottom: 40, borderBottom: '1px solid var(--line)', paddingBottom: 16 }}>
            <Link
              href="/admin"
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                color: 'var(--accent)',
                textDecoration: 'none',
                borderBottom: '2px solid var(--accent)',
                paddingBottom: 8,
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
            <Link
              href="/admin/analytics"
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                color: 'var(--fg-muted)',
                textDecoration: 'none',
              }}
            >
              ANALYTICS
            </Link>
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
            <Link
              href="/admin/errors"
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                color: 'var(--fg-muted)',
                textDecoration: 'none',
              }}
            >
              ERRORS
            </Link>
            <Link
              href="/admin/hub"
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                color: 'var(--fg-muted)',
                textDecoration: 'none',
              }}
            >
              HUB POSTS
            </Link>
            <Link
              href="/admin/support"
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                color: 'var(--fg-muted)',
                textDecoration: 'none',
              }}
            >
              SUPPORT
            </Link>
            <Link
              href="/admin/crafts"
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                color: 'var(--fg-muted)',
                textDecoration: 'none',
              }}
            >
              CRAFTS
            </Link>
            <Link
              href="/admin/reports"
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                color: 'var(--fg-muted)',
                textDecoration: 'none',
              }}
            >
              REPORTS
            </Link>
            <Link
              href="/admin/channel-presets"
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                color: 'var(--fg-muted)',
                textDecoration: 'none',
              }}
            >
              CHANNELS
            </Link>
            <Link
              href="/admin/formats"
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                color: 'var(--fg-muted)',
                textDecoration: 'none',
              }}
            >
              FORMATS
            </Link>
            <Link
              href="/admin/brief-questions"
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                color: 'var(--fg-muted)',
                textDecoration: 'none',
              }}
            >
              BRIEF
            </Link>
            <Link
              href="/admin/path"
              style={{
                fontFamily: 'var(--mono)',
                fontSize: 11,
                letterSpacing: 'var(--caps-track)',
                color: 'var(--fg-muted)',
                textDecoration: 'none',
              }}
            >
              PATH
            </Link>
          </div>

          <h2 style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)', margin: '0 0 16px' }}>
            WAITING ON YOU
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 40 }}>
            {[
              { label: 'Open reports', value: queues.data?.openReports ?? null, href: '/admin/reports', sub: queues.data?.oldestReportDays ? `oldest waiting ${queues.data.oldestReportDays}d` : 'flagged content to settle' },
              { label: 'Support needs an answer', value: queues.data?.supportWaiting ?? null, href: '/admin/support', sub: 'member cases, oldest first' },
              { label: 'Errors, last 24 hours', value: queues.data?.errors24h ?? null, href: '/admin/errors', sub: 'crashes the app reported' },
              { label: 'Hub drafts', value: queues.data?.hubDrafts ?? null, href: '/admin/hub', sub: "What's new, not yet live" },
              { label: 'New sign-ups, 7 days', value: queues.data?.signups7d ?? null, href: '/admin/users', sub: 'accounts just created' },
            ].map(card => (
              <Link
                key={card.label}
                href={card.href}
                style={{
                  padding: 20,
                  background: 'rgba(var(--ink-rgb), 0.02)',
                  border: '1px solid var(--line)',
                  borderRadius: 8,
                  textDecoration: 'none',
                  color: 'var(--fg)',
                  display: 'block',
                }}
              >
                <div
                  aria-busy={queues.loading}
                  style={{ fontSize: 'var(--display-4)', fontFamily: 'var(--display)', fontWeight: 800, color: card.value ? 'var(--accent)' : 'var(--fg)', minHeight: '2.2rem' }}
                >
                  {queues.loading
                    ? <div className="skeleton" aria-hidden="true" style={{ height: '1.8rem', width: 56, borderRadius: 4 }} />
                    : card.value ?? '—'}
                </div>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)', marginTop: 8 }}>
                  {card.label}
                </div>
                <div style={{ fontSize: 11, color: 'var(--fg-muted)', marginTop: 4 }}>
                  {card.sub}
                </div>
              </Link>
            ))}
          </div>

          <h2 style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-muted)', margin: '0 0 16px' }}>
            PLATFORM TOTALS
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 24, marginBottom: 40 }}>
            {[
              { label: 'Total Users', value: stats.totalUsers, icon: Users },
              { label: 'Total Projects', value: stats.totalProjects, icon: Activity },
              { label: 'Total Scripts', value: stats.totalScripts, icon: Activity },
              { label: 'Total Jobs', value: stats.totalJobs, icon: Activity },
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
                <div
                  aria-busy={loading}
                  style={{ fontSize: 'var(--display-3)', fontFamily: 'var(--display)', fontWeight: 800, color: 'var(--accent)', minHeight: '2.4rem' }}
                >
                  {loading
                    ? <div className="skeleton" aria-hidden="true" style={{ height: '2rem', width: 72, borderRadius: 4 }} />
                    : stat.value}
                </div>
              </div>
            ))}
          </div>

          <div style={{ padding: 24, background: 'rgba(var(--ink-rgb), 0.02)', border: '1px solid rgba(var(--ink-rgb), 0.08)', borderRadius: 8 }}>
            <h2 style={{ fontFamily: 'var(--display)', fontSize: '1.2rem', letterSpacing: '-0.02em', marginBottom: 16 }}>
              QUICK ACTIONS
            </h2>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link
                href="/admin/users"
                style={{
                  padding: '12px 24px',
                  background: 'var(--accent)',
                  color: 'var(--on-accent)',
                  border: 'none',
                  borderRadius: 4,
                  fontFamily: 'var(--mono)',
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: 'var(--caps-track)',
                  cursor: 'pointer',
                  textDecoration: 'none',
                }}
              >
                Manage Users
              </Link>
              <Link
                href="/admin/analytics"
                style={{
                  padding: '12px 24px',
                  background: 'transparent',
                  color: 'var(--fg)',
                  border: '1px solid rgba(var(--ink-rgb), 0.2)',
                  borderRadius: 4,
                  fontFamily: 'var(--mono)',
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: 'var(--caps-track)',
                  cursor: 'pointer',
                  textDecoration: 'none',
                }}
              >
                View Analytics
              </Link>
            </div>
          </div>

          <div style={{ marginTop: 40, padding: 24, background: 'rgba(var(--info-rgb), 0.05)', border: '1px solid rgba(var(--info-rgb), 0.2)', borderRadius: 8 }}>
            <h3 style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', marginBottom: 12 }}>
              ADMIN FEATURES
            </h3>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, fontSize: 12, lineHeight: 1.8 }}>
              <li>✓ View all users and their roles</li>
              <li>✓ Manage user permissions and roles</li>
              <li>✓ View platform analytics and statistics</li>
              <li>✓ Monitor project creation and usage</li>
              <li>✓ Access system logs and activity</li>
              <li>✓ Manage platform settings</li>
            </ul>
          </div>
        </div>
      </div>
    </ProtectedPage>
  );
}
