'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { ProtectedPage, useOSGate } from '@/lib/os';
import { ArrowLeft, Shield, Edit2, Trash2, Ban, UserCheck } from 'lucide-react';
import { useToast } from '@/components/ui/Toast';
import { useConfirm } from '@/components/ui/Confirm';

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
  const [selectedUser, setSelectedUser] = useState<string | null>(null);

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
    if (error) { toast(error.message || 'Could not change admin rights', 'error'); return; }
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, is_admin: !currentAdmin } : u));
    toast(currentAdmin ? 'Admin rights removed' : 'Admin rights granted', 'success');
  };

  // Suspending stops sign-in and ends their sessions; nothing of theirs is deleted, and it can be lifted.
  const toggleSuspended = async (u: UserRow) => {
    const suspend = !u.suspended;
    if (suspend && !(await confirm({ title: `Suspend ${u.username}?`, message: 'They are signed out and cannot sign back in. Nothing of theirs is deleted, and you can lift it any time. It is recorded in the audit log.', confirmLabel: 'Suspend' }))) return;
    const { error } = await supabase.rpc('admin_set_suspended', { p_user: u.id, p_suspended: suspend });
    if (error) { toast(error.message || 'Could not change that', 'error'); return; }
    setUsers(prev => prev.map(x => x.id === u.id ? { ...x, suspended: suspend } : x));
    toast(suspend ? `${u.username} is suspended` : `${u.username} can sign in again`, 'success');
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
            <Link href="/admin" aria-label="Back to admin" style={{ color: 'var(--fg)', textDecoration: 'none' }}>
              <ArrowLeft size={20} />
            </Link>
            <h1 style={{ fontFamily: 'var(--display)', fontSize: '1.2rem', letterSpacing: '-0.02em', margin: 0 }}>
              USER MANAGEMENT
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
                color: 'var(--fg-muted)',
                textDecoration: 'none',
              }}
            >
              DASHBOARD
            </Link>
            <span style={{
              fontFamily: 'var(--mono)',
              fontSize: 11,
              letterSpacing: 'var(--caps-track)',
              color: 'var(--accent)',
              borderBottom: '2px solid var(--accent)',
              paddingBottom: 8,
            }}>
              USERS
            </span>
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
          </div>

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
                    USERNAME
                  </th>
                  <th style={{ padding: 16, textAlign: 'left', color: 'var(--fg-muted)', fontWeight: 600 }}>
                    ROLE
                  </th>
                  <th style={{ padding: 16, textAlign: 'left', color: 'var(--fg-muted)', fontWeight: 600 }}>
                    STATUS
                  </th>
                  <th style={{ padding: 16, textAlign: 'left', color: 'var(--fg-muted)', fontWeight: 600 }}>
                    JOINED
                  </th>
                  <th style={{ padding: 16, textAlign: 'left', color: 'var(--fg-muted)', fontWeight: 600 }}>
                    ACTIONS
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5} style={{ padding: 24, textAlign: 'center', opacity: 0.5 }}>
                      LOADING...
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ padding: 24, textAlign: 'center', opacity: 0.5 }}>
                      NO USERS FOUND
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
                          {user.suspended && <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 9999, border: '1px solid var(--danger)', color: 'var(--danger)' }}>Suspended</span>}
                          {user.is_sample && <span style={{ fontSize: 11, padding: '2px 8px', borderRadius: 9999, border: '1px solid var(--fg-muted)', color: 'var(--fg-muted)' }}>Sample</span>}
                        </div>
                      </td>
                      <td style={{ padding: 16 }}>
                        <span style={{
                          padding: '4px 8px',
                          background: user.is_admin ? 'rgba(var(--accent-rgb), 0.1)' : 'rgba(var(--info-rgb), 0.1)',
                          border: `1px solid ${user.is_admin ? 'var(--accent)' : 'rgba(var(--info-rgb), 0.3)'}`,
                          borderRadius: 4,
                          color: user.is_admin ? 'var(--accent)' : 'var(--info)',
                        }}>
                          {user.is_admin ? 'ADMIN' : 'USER'}
                        </span>
                      </td>
                      <td style={{ padding: 16 }}>
                        <span style={{
                          color: user.status === 'OPEN' ? 'var(--ok)' : '#ff9500',
                        }}>
                          {user.status}
                        </span>
                      </td>
                      <td style={{ padding: 16, opacity: 0.6 }}>
                        {new Date(user.created_at).toLocaleDateString()}
                      </td>
                      <td style={{ padding: 16 }}>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            aria-label={user.is_admin ? 'Remove admin' : 'Make admin'}
                            // The database refuses anyone removing their own admin rights (so there is always an admin): say so here instead of offering a button that always fails.
                            disabled={user.id === meId && !!user.is_admin}
                            onClick={() => toggleAdminRole(user.id, user.is_admin || false)}
                            style={{
                              display: 'flex',
                              gap: 4,
                              alignItems: 'center',
                              padding: '6px 12px',
                              background: 'transparent',
                              border: '1px solid rgba(var(--accent-rgb), 0.3)',
                              color: 'var(--accent)',
                              borderRadius: 4,
                              fontSize: 11,
                              fontFamily: 'var(--mono)',
                              opacity: user.id === meId && user.is_admin ? 0.4 : 1,
                              cursor: user.id === meId && user.is_admin ? 'not-allowed' : 'pointer',
                            }}
                            title={user.id === meId && user.is_admin ? 'You cannot remove your own admin rights' : user.is_admin ? 'Remove admin' : 'Make admin'}
                          >
                            <Shield size={10} />
                          </button>
                          {!user.is_admin && (
                            <button
                              type="button"
                              aria-label={user.suspended ? `Lift suspension for ${user.username}` : `Suspend ${user.username}`}
                              title={user.suspended ? 'Lift suspension' : 'Suspend'}
                              onClick={(e) => { e.stopPropagation(); void toggleSuspended(user); }}
                              style={{ display: 'flex', alignItems: 'center', padding: '6px 12px', background: 'transparent', border: '1px solid rgba(var(--ink-rgb), 0.2)', color: user.suspended ? 'var(--ok)' : 'var(--danger)', borderRadius: 4, cursor: 'pointer' }}
                            >
                              {user.suspended ? <UserCheck size={12} /> : <Ban size={12} />}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: 24, padding: 16, background: 'rgba(var(--info-rgb), 0.05)', border: '1px solid rgba(var(--info-rgb), 0.2)', borderRadius: 4, fontSize: 11 }}>
            <p style={{ margin: 0, color: 'var(--fg-muted)' }}>
              <strong>Total Users:</strong> {users.length}
              {' | '}
              <strong>Admins:</strong> {users.filter(u => u.is_admin).length}
            </p>
          </div>
        </div>
      </div>
    </ProtectedPage>
  );
}
