'use client';

import { Select } from '@/components/ui/Select';
import React, { useEffect, useMemo, useState } from 'react';
import { useLoad } from '@/lib/hooks/useLoad';
import Link from 'next/link';
import { Download, Search, Clock, User, Zap } from 'lucide-react';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { readable } from '@/lib/util/color';
import { actionTone, describeAction, describeDetails, resourceHref } from '@/lib/audit/describe';
import { getActivitySummary, getMostActiveUsers, listCspReportCounts, type AuditAction } from '@/lib/supabase/audit';
import { AUDIT_PRESETS, auditLogsToCsv, downloadCsv, fetchAllAuditLogs, searchAuditLogsPage } from '@/lib/audit/export';
import { supabase } from '@/lib/supabase/client';
import { useToast } from '@/components/ui/Toast';
import { SkeletonList } from '@/components/ui/Skeleton';
import { useLoadingHold } from '@/components/ui/useLoadingHold';

const ACTIONS: AuditAction[] = [
  'user_login',
  'user_logout',
  'user_created',
  'user_deleted',
  'role_changed',
  'project_created',
  'project_deleted',
  'project_updated',
  'script_created',
  'script_deleted',
  'script_updated',
  'crew_invited',
  'crew_removed',
  'crew_role_changed',
  'job_created',
  'job_closed',
  'admin_action',
  'admin_close_job',
  'admin_hide_message',
  'admin_unhide_message',
  'admin_suspend_user',
  'admin_unsuspend_user',
];

const NO_ACTIVITY = { loginsLastHour: 0, actionsLast24h: 0, projectsCreated24h: 0 };

export default function AuditLogsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<AuditAction | ''>('');
  const [preset, setPreset] = useState('');
  const [page, setPage] = useState(0);
  const { toast } = useToast();

  const pageSize = 50;

  const presetActions = AUDIT_PRESETS.find((p) => p.id === preset)?.actions;
  // The search runs in the database over the whole log (A1), so it finds a row on any page, not only the loaded one.
  const fetched = useLoad(`${page}:${actionFilter}:${preset}:${searchTerm.trim()}`, () =>
    searchAuditLogsPage(supabase, { action: actionFilter || undefined, actions: presetActions, search: searchTerm }, page * pageSize, pageSize));
  const loading = useLoadingHold(fetched.loading);
  const totalLogs = fetched.data?.count ?? 0;
  const logs = useMemo(() => fetched.data?.logs ?? [], [fetched.data]);

  const summary = useLoad('summary', async () => ({ activity: await getActivitySummary(), users: await getMostActiveUsers(5) }));
  const cspCounts = useLoad('csp-counts', () => listCspReportCounts(25));
  const activitySummary = summary.data?.activity ?? NO_ACTIVITY;
  const activeUsers: any[] = summary.data?.users ?? [];
  useEffect(() => { if (fetched.error) console.error('Failed to load audit logs:', fetched.error); }, [fetched.error]);
  useEffect(() => { if (summary.error) console.error('Failed to load activity summary:', summary.error); }, [summary.error]);

  const exportLogs = () => {
    downloadCsv(auditLogsToCsv(logs), `audit-logs-page-${page + 1}-${new Date().toISOString()}.csv`);
  };

  // Every row the action filter and the search match, read from the database in batches.
  const [exportingAll, setExportingAll] = useState(false);
  const exportAllMatches = async () => {
    setExportingAll(true);
    try {
      const all = await fetchAllAuditLogs(supabase, { action: actionFilter || undefined, actions: presetActions, search: searchTerm });
      if (all.length === 0) { toast('No logs match, so there is nothing to export. Clear the search or filter first.', 'info'); return; }
      downloadCsv(auditLogsToCsv(all), `audit-logs-all-${new Date().toISOString()}.csv`);
      toast(`Exported ${all.length} log${all.length === 1 ? '' : 's'}`, 'success');
    } catch (e) {
      toast(`Could not export: ${e instanceof Error ? e.message : String(e)}`, 'error');
    } finally {
      setExportingAll(false);
    }
  };

  const actionHex = actionTone;

  const totalPages = Math.ceil(totalLogs / pageSize);

  return (
    <>
      <p style={{ color: 'var(--fg-muted)', margin: '0 0 24px', maxWidth: '60ch' }}>Who did what, and when. Search it, filter it, or take it away as a spreadsheet.</p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 24 }}>
        <Button type="button" variant="quiet" size="sm" title="Download the rows shown on this page as CSV" onClick={exportLogs}>
          <Download size={14} aria-hidden /> Export page
        </Button>
        <Button type="button" variant="quiet" size="sm" title="Download every log the search and action filter match, across all pages, as CSV" onClick={exportAllMatches} disabled={exportingAll} aria-busy={exportingAll}>
          <Download size={14} aria-hidden /> {exportingAll ? 'Exporting…' : 'Export all matches'}
        </Button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 32 }}>
        {[
          { label: 'Logins (1h)', value: activitySummary.loginsLastHour, icon: User },
          { label: 'Actions (24h)', value: activitySummary.actionsLast24h, icon: Zap },
          { label: 'Projects created (24h)', value: activitySummary.projectsCreated24h, icon: Clock },
        ].map(stat => (
          <div
            key={stat.label}
            style={{
              padding: 16,
              background: 'rgba(var(--accent-rgb), 0.05)',
              border: '1px solid rgba(var(--accent-rgb), 0.2)',
              borderRadius: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
              <stat.icon size={14} style={{ color: 'var(--accent)' }} />
              <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>{stat.label}</span>
            </div>
            <div style={{ fontSize: 'var(--display-4)', fontFamily: 'var(--display)', fontWeight: 800, color: 'var(--accent)' }}>
              {stat.value}
            </div>
          </div>
        ))}
      </div>

      {cspCounts.data && cspCounts.data.length > 0 && (
        <section aria-label="Content-Security-Policy reports" style={{ marginBottom: 32 }}>
          <h2 style={{ fontFamily: 'var(--display)', fontSize: 'var(--display-3)', fontWeight: 700, margin: '0 0 6px' }}>Content-Security-Policy reports</h2>
          <p style={{ color: 'var(--fg-muted)', fontSize: 13, margin: '0 0 10px', maxWidth: '60ch' }}>Blocked hosts by directive and day. Paths and queries are never kept; the counts come from the report route (0 to 500 distinct pairs a day).</p>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 4, fontFamily: 'var(--mono)', fontSize: 12 }}>
            {cspCounts.data.map((r) => (
              <li key={`${r.day}-${r.directive}-${r.blocked_host}`}>{r.day} · {r.directive} → {r.blocked_host} — {r.count}</li>
            ))}
          </ul>
        </section>
      )}

      <div role="group" aria-label="Saved filters" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {AUDIT_PRESETS.map((p) => (
          <Button key={p.id} type="button" size="sm" variant={preset === p.id ? 'primary' : 'quiet'} aria-pressed={preset === p.id}
            onClick={() => { setPreset(preset === p.id ? '' : p.id); setPage(0); }}>{p.label}</Button>
        ))}
      </div>
      {/* On a phone the action filter drops under the search, so the search keeps a usable width (3.89). */}
      <div data-testid="audit-filters" style={{ marginBottom: 24, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 240px', minWidth: 0 }}>
          <Input
            icon={<Search size={16} />}
            label="Search"
            placeholder="Search by user, action or resource"
            value={searchTerm}
            onChange={e => {
              setSearchTerm(e.target.value);
              setPage(0);
            }}
          />
        </div>
        <Select
          aria-label="Filter by action"
          value={actionFilter}
          onChange={e => {
            setActionFilter(e.target.value as AuditAction | '');
            setPage(0);
          }}
          size="sm"
        >
          <option value="">All actions</option>
          {ACTIONS.map(action => (
            <option key={action} value={action}>
              {describeAction(action)}
            </option>
          ))}
        </Select>
      </div>

      <div style={{ overflowX: 'auto', marginBottom: 24 }}>
        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontFamily: 'var(--mono)',
            fontSize: 11,
          }}
        >
          <thead>
            <tr style={{ borderBottom: '1px solid var(--line)' }}>
              <th style={{ padding: 12, textAlign: 'left', color: 'var(--fg-muted)', fontWeight: 600 }}>Timestamp</th>
              <th style={{ padding: 12, textAlign: 'left', color: 'var(--fg-muted)', fontWeight: 600 }}>User</th>
              <th style={{ padding: 12, textAlign: 'left', color: 'var(--fg-muted)', fontWeight: 600 }}>Action</th>
              <th style={{ padding: 12, textAlign: 'left', color: 'var(--fg-muted)', fontWeight: 600 }}>Resource</th>
              <th style={{ padding: 12, textAlign: 'left', color: 'var(--fg-muted)', fontWeight: 600 }}>Details</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} style={{ padding: 16 }}>
                  <SkeletonList label="Loading the audit log" rows={6} height={36} />
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: 24, textAlign: 'center', opacity: 0.5 }}>
                  No logs found
                </td>
              </tr>
            ) : (
              logs.map(log => (
                <tr key={log.id} style={{ borderBottom: '1px solid rgba(var(--ink-rgb), 0.05)' }}>
                  <td style={{ padding: 12, opacity: 0.7 }}>
                    {new Date(log.created_at).toLocaleString()}
                  </td>
                  <td style={{ padding: 12 }}>
                    <span
                      style={{
                        background: 'rgba(var(--ink-rgb), 0.06)',
                        padding: '2px 8px',
                        borderRadius: 4,
                        color: 'var(--fg)',
                      }}
                    >
                      {log.username || 'Deleted account'}
                    </span>
                  </td>
                  <td style={{ padding: 12 }}>
                    <span
                      style={{
                        background: `${actionHex(log.action)}20`,
                        padding: '2px 8px',
                        borderRadius: 4,
                        color: readable(actionHex(log.action)),
                      }}
                    >
                      {describeAction(log.action, log.resource_type)}
                    </span>
                  </td>
                  <td style={{ padding: 12 }}>
                    <span style={{ color: 'var(--fg-muted)' }}>{log.resource_type}</span>
                    {log.resource_id && (resourceHref(log.resource_type, log.resource_id)
                      ? <> · <Link href={resourceHref(log.resource_type, log.resource_id)!} style={{ color: 'var(--accent)' }}>Look at it</Link></>
                      : ` (${log.resource_id})`)}
                  </td>
                  <td style={{ padding: 12, fontSize: 11, color: 'var(--fg-dim)' }}>
                    {describeDetails(log.details)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginBottom: 24 }}>
          <Button type="button" variant="quiet" size="sm" onClick={() => setPage(Math.max(0, page - 1))} disabled={page === 0}>Previous</Button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 12px' }}>
            <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>
              Page {page + 1} of {totalPages} ({totalLogs} total)
            </span>
          </div>
          <Button type="button" variant="quiet" size="sm" onClick={() => setPage(Math.min(totalPages - 1, page + 1))} disabled={page >= totalPages - 1}>Next</Button>
        </div>
      )}

      {activeUsers.length > 0 && (
        <div style={{ padding: 24, background: 'rgba(var(--ink-rgb), 0.02)', border: '1px solid rgba(var(--ink-rgb), 0.08)', borderRadius: 8 }}>
          <h2
            style={{
              fontFamily: 'var(--display)',
              fontSize: '1rem',
              marginBottom: 16,
              marginTop: 0,
            }}
          >
            Most active users (7 days)
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
            {activeUsers.map(user => (
              <div key={user.userId} style={{ padding: 12, background: 'rgba(var(--ink-rgb), 0.04)', borderRadius: 4 }}>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 11, marginBottom: 4 }}>
                  {user.username}
                </div>
                <div style={{ fontFamily: 'var(--display)', fontSize: '1.2rem', fontWeight: 700, color: 'var(--accent)' }}>
                  {user.actionCount}
                </div>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>actions</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
