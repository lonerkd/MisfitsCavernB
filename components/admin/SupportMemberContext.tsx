'use client';

// The member beside a support thread (A2): who they are, since when and the
// last errors their browser reported, so an admin answers with the context in view. Reads only what an admin may
// already read (profiles; client_errors is admin-only by RLS), so nothing here widens access.

import Link from 'next/link';
import { useLoad } from '@/lib/hooks/useLoad';
import { redactPath, redactStack } from '@/lib/errors/redactStack';
import { getMemberContext } from '@/lib/supabase/member-context';

export function SupportMemberContext({ userId }: { userId: string }) {
  const loaded = useLoad(`support-member:${userId}`, () => getMemberContext(userId));

  if (loaded.loading) return <p aria-busy="true" style={{ margin: 0, fontSize: 12, color: 'var(--fg-muted)' }}>Loading the member…</p>;
  if (loaded.error || !loaded.data) return <p role="alert" style={{ margin: 0, fontSize: 12, color: 'var(--danger)' }}>Could not load the member’s context.</p>;
  const { profile, errors, overview } = loaded.data;
  if (!profile) return <p style={{ margin: 0, fontSize: 12, color: 'var(--fg-muted)' }}>This account no longer exists.</p>;
  return (
    <aside aria-label="Member context" style={{ display: 'grid', gap: 6, padding: 12, borderRadius: 8, border: '1px solid rgba(var(--ink-rgb), 0.1)', fontSize: 12, color: 'var(--fg-muted)' }}>
      <div>
        <Link href={`/crew/${userId}`} style={{ color: 'var(--accent)' }}>@{profile.username}</Link>
        {profile.role ? <> · {profile.role}</> : null}
        {profile.created_at ? <> · joined {new Date(profile.created_at).toLocaleDateString()}</> : null}
        {' · '}<Link href="/admin/users" style={{ color: 'var(--accent)' }}>manage account</Link>
      </div>
      {overview.suspended_at ? (
        <div role="status" style={{ color: 'var(--danger)' }}>
          Suspended {new Date(overview.suspended_at).toLocaleDateString()}{overview.suspended_reason ? ` · ${overview.suspended_reason}` : ''}
        </div>
      ) : null}
      <div>
        {overview.projects.length === 0 ? 'No projects.' : (
          <>
            <div style={{ marginBottom: 4 }}>Projects ({overview.projects.length})</div>
            <ul style={{ margin: 0, paddingLeft: 16, display: 'grid', gap: 2 }}>
              {overview.projects.map((p) => (
                <li key={p.id}><Link href={`/projects/${p.id}`} style={{ color: 'var(--accent)' }}>{p.title}</Link> · {p.relation}</li>
              ))}
            </ul>
          </>
        )}
      </div>
      <div>
        {errors.length === 0 ? 'No errors reported from their browser.' : (
          <>
            <div style={{ marginBottom: 4 }}>Recent errors ({errors.length}) · <Link href="/admin/errors" style={{ color: 'var(--accent)' }}>all errors</Link></div>
            <ul style={{ margin: 0, paddingLeft: 16, display: 'grid', gap: 2 }}>
              {errors.map((e) => (
                <li key={e.id}>{new Date(e.created_at).toLocaleDateString()} · {redactStack(e.message).slice(0, 90)}{e.path ? ` · ${redactPath(e.path)}` : ''}</li>
              ))}
            </ul>
          </>
        )}
      </div>
    </aside>
  );
}
