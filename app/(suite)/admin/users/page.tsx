'use client';

import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase/client';
import { useOSGate } from '@/lib/os';
import { Shield, Ban, UserCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { Select } from '@/components/ui/Select';
import { BADGES, BADGE_LABEL, listBadges, setBadge, type Badge } from '@/lib/hub/badges';
import { useConfirm } from '@/components/ui/Confirm';
import { SkeletonList } from '@/components/ui/Skeleton';
import { useLoadingHold } from '@/components/ui/useLoadingHold';

interface UserRow {
  id: string;
  username: string;
  email?: string;
  role: string;
  status: 'OPEN' | 'BUSY';
  is_admin?: boolean;
  suspended?: boolean;
  is_sample?: boolean;
  created_at: string;
}

export default function AdminUsersPage() {
  const meId = useOSGate().user?.id ?? null;
  const { toast } = useToast();
  const confirm = useConfirm();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const waiting = useLoadingHold(loading);
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [badges, setBadges] = useState<Map<string, Badge[]>>(new Map());
  useEffect(() => { listBadges().then(setBadges).catch(() => toast('Could not load badges. Reload the page to try again.', 'error')); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const flipBadge = async (userId: string, badge: Badge) => {
    const has = (badges.get(userId) ?? []).includes(badge);
    const err = await setBadge(userId, badge, !has);
    if (err) { toast(err, 'error'); return; }
    setBadges((prev) => { const next = new Map(prev); const cur = (next.get(userId) ?? []).filter((b) => b !== badge); next.set(userId, has ? cur : [...cur, badge].sort((a, b) => BADGES.indexOf(a) - BADGES.indexOf(b))); return next; });
    toast(has ? `${BADGE_LABEL[badge]} removed` : `${BADGE_LABEL[badge]} given`, 'success');
  };

  useEffect(() => {
    let alive = true;
    supabase.rpc('admin_list_users').then(({ data, error }) => {
      if (!alive) return;
      if (error) console.error('Failed to load users:', error);
      else if (data) setUsers(data as UserRow[]);
      setLoading(false);
    });
    return () => { alive = false; };
  }, []);

  // Admin rights change only through set_user_admin (admins only; enforced in
  // the database), and the list reflects the result only once it succeeded.
  const toggleAdminRole = async (userId: string, currentAdmin: boolean) => {
    const { error } = await supabase.rpc('set_user_admin', { p_user: userId, p_admin: !currentAdmin });
    if (error) { toast(error.message || 'Could not change admin rights. Try again.', 'error'); return; }
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, is_admin: !currentAdmin } : u));
    toast(currentAdmin ? 'Admin rights removed' : 'Admin rights granted', 'success');
  };

  // Suspending stops sign-in and ends their sessions; nothing of theirs is deleted, and it can be lifted.
  const toggleSuspended = async (u: UserRow) => {
    const suspend = !u.suspended;
    if (suspend && !(await confirm({ title: `Suspend ${u.username}?`, message: 'They are signed out and cannot sign back in. Nothing of theirs is deleted, and you can lift it any time. It is recorded in the audit log.', confirmLabel: 'Suspend' }))) return;
    const { error } = await supabase.rpc('admin_set_suspended', { p_user: u.id, p_suspended: suspend });
    if (error) { toast(error.message || 'Could not change that. Try again.', 'error'); return; }
    setUsers(prev => prev.map(x => x.id === u.id ? { ...x, suspended: suspend } : x));
    toast(suspend ? `${u.username} is suspended` : `${u.username} can sign in again`, 'success');
  };

  return (
    <>
      <p style={{ color: 'var(--fg-muted)', margin: '0 0 24px', maxWidth: '60ch' }}>Everyone with an account. Admin rights and suspensions are changed here, and both are recorded.</p>
      <div style={{
        overflowX: 'auto',
        border: '1px solid var(--line)',
        borderRadius: 8,
      }}>
        <table style={{
          width: '100%',
          borderCollapse: 'collapse',
          fontFamily: 'var(--mono)',
          fontSize: 11,
        }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--line)' }}>
              <th style={{ padding: 16, textAlign: 'left', color: 'var(--fg-muted)', fontWeight: 600 }}>
                Username
              </th>
              <th style={{ padding: 16, textAlign: 'left', color: 'var(--fg-muted)', fontWeight: 600 }}>
                Role
              </th>
              <th style={{ padding: 16, textAlign: 'left', color: 'var(--fg-muted)', fontWeight: 600 }}>
                Status
              </th>
              <th style={{ padding: 16, textAlign: 'left', color: 'var(--fg-muted)', fontWeight: 600 }}>
                Joined
              </th>
              <th style={{ padding: 16, textAlign: 'left', color: 'var(--fg-muted)', fontWeight: 600 }}>
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {waiting ? (
              <tr>
                <td colSpan={5} style={{ padding: 16 }}>
                  <SkeletonList label="Loading users" rows={5} height={40} />
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: 24, textAlign: 'center', opacity: 0.5 }}>
                  No users found
                </td>
              </tr>
            ) : (
              users.map(user => (
                <tr
                  key={user.id}
                  style={{
                    borderBottom: '1px solid rgba(var(--ink-rgb), 0.05)',
                    background: selectedUser === user.id ? 'rgba(var(--accent-rgb), 0.05)' : undefined,
                  }}
                  onClick={() => setSelectedUser(selectedUser === user.id ? null : user.id)}
                >
                  <td style={{ padding: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {user.is_admin && <Shield size={12} style={{ color: 'var(--accent)' }} />}
                      {user.username}
                      {(badges.get(user.id) ?? []).map((b) => <span key={b} style={{ fontSize: 11, padding: '2px 8px', borderRadius: 9999, border: '1px solid var(--accent)', color: 'var(--accent)' }}>{BADGE_LABEL[b]}</span>)}
                      {user.suspended && <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 9999, border: '1px solid var(--danger)', color: 'var(--danger)' }}>Suspended</span>}
                      {user.is_sample && <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 9999, border: '1px solid var(--fg-muted)', color: 'var(--fg-muted)' }}>Sample</span>}
                    </div>
                  </td>
                  <td style={{ padding: 16 }}>
                    <span style={{ fontSize: 12, color: user.is_admin ? 'var(--accent)' : 'var(--fg-muted)', fontWeight: user.is_admin ? 600 : 400 }}>{user.is_admin ? 'Admin' : 'User'}</span>
                  </td>
                  <td style={{ padding: 16 }}>
                    <span style={{
                      color: user.status === 'OPEN' ? 'var(--ok)' : 'var(--warn)',
                    }}>
                      {user.status === 'OPEN' ? 'Open' : 'Busy'}
                    </span>
                  </td>
                  <td style={{ padding: 16, opacity: 0.6 }}>
                    {new Date(user.created_at).toLocaleDateString()}
                  </td>
                  <td style={{ padding: 16 }}>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <Select
                        value=""
                        size="sm"
                        aria-label={`Badges for ${user.username}`}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => { const b = e.target.value as Badge; if (b) void flipBadge(user.id, b); }}
                      >
                        <option value="">Badges…</option>
                        {BADGES.map((b) => <option key={b} value={b}>{(badges.get(user.id) ?? []).includes(b) ? `Remove ${BADGE_LABEL[b]}` : `Give ${BADGE_LABEL[b]}`}</option>)}
                      </Select>
                      <Button
                        type="button"
                        variant="quiet"
                        size="sm"
                        aria-label={user.is_admin ? `Remove admin: ${user.username}` : `Make admin: ${user.username}`}
                        // The database refuses anyone removing their own admin rights (so there is always an admin): say so here instead of offering a button that always fails.
                        disabled={user.id === meId && !!user.is_admin}
                        onClick={() => toggleAdminRole(user.id, user.is_admin || false)}
                        title={user.id === meId && user.is_admin ? 'You cannot remove your own admin rights' : user.is_admin ? 'Remove admin' : 'Make admin'}
                      >
                        <Shield size={14} aria-hidden /> {user.is_admin ? 'Remove admin' : 'Make admin'}
                      </Button>
                      {!user.is_admin && (
                        <Button
                          type="button"
                          variant={user.suspended ? 'quiet' : 'danger'}
                          size="sm"
                          aria-label={user.suspended ? `Lift suspension for ${user.username}` : `Suspend ${user.username}`}
                          title={user.suspended ? 'Lift suspension' : 'Suspend'}
                          onClick={(e) => { e.stopPropagation(); void toggleSuspended(user); }}
                        >
                          {user.suspended ? <UserCheck size={14} aria-hidden /> : <Ban size={14} aria-hidden />} {user.suspended ? 'Lift suspension' : 'Suspend'}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

    </>
  );
}
