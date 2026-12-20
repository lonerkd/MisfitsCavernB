'use client';

import React, { useState, useEffect } from 'react';
import { Save, LogOut, ExternalLink, Film, FileText, Briefcase, Settings } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { getMyWork, getProfile, liveProjectCount, saveMyProfile } from '@/lib/supabase/profiles';
import { withTimeout } from '@/lib/supabase/withTimeout';
import Avatar from '@/components/ui/Avatar';
import { useConfirm } from '@/components/ui/Confirm';
import { CraftPicker } from '@/components/crafts/CraftPicker';
import { AwayEditor } from '@/components/availability/AwayEditor';
import ProfileLoading from './loading';
import { PillZone } from '@/components/island/PillZone';


const fieldStyle: React.CSSProperties = {
  width: '100%',
  padding: 12,
  background: 'rgba(var(--ink-rgb), 0.05)',
  border: '1px solid var(--line)',
  color: 'var(--fg)',
  fontFamily: 'var(--mono)',
  fontSize: 11,
  boxSizing: 'border-box',
  outline: 'none',
};

export default function ProfilePage() {
  const confirm = useConfirm();
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [stats, setStats] = useState({ scripts: 0, projects: 0, jobs: 0 });
  const [scriptsList, setScriptsList] = useState<any[]>([]);
  const [projectsList, setProjectsList] = useState<any[]>([]);
  const [jobsList, setJobsList] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'scripts' | 'projects' | 'jobs' | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    withTimeout(supabase.auth.getSession(), 12000, 'getSession timed out').then(async ({ data }) => {
      if (!data.session?.user) {
        setUser(null);
        setLoading(false);
        return;
      }
      setUser(data.session.user);

      const userId = data.session.user.id;
      const [prof, work] = await Promise.all([getProfile(userId), getMyWork(userId)]);
      if (prof) setProfile(prof);

      setScriptsList(work.scripts);
      setProjectsList(work.projects);
      setJobsList(work.jobs);

      setStats({ scripts: work.scripts.length, projects: liveProjectCount(work.projects), jobs: work.jobs.length });
      setLoading(false);
    }).catch((err) => {
      console.error('Failed to load profile:', err);
      setMessage('Error: could not load your profile');
      setLoading(false);
    });
  }, []);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);

    let error: { message?: string } | null = null;
    try { await saveMyProfile(user.id, profile); } catch (e) { error = e as { message?: string }; }

    setSaving(false);
    setMessage(error ? `Error: ${error.message ?? 'could not save'}` : '✓ SAVED');
    setTimeout(() => setMessage(''), 3000);
  };

  const handleSignOut = async () => {
    if (!await confirm({ message: 'Sign out of The Cavern?', confirmLabel: 'SIGN OUT', danger: false })) return;
    const { forgetThisDevicePush } = await import('@/lib/push/client');
    await forgetThisDevicePush();
    const { forgetMyCopies } = await import('@/lib/studio/live');
    await forgetMyCopies();
    await supabase.auth.signOut();
    router.replace('/auth');
  };

  // The route's own frame, so the wait reads as one continuous load instead of
  // the shaped loader snapping to a bare line of text (loading system, 3.68).
  if (loading) return <ProfileLoading />;

  if (!user) {
    return (
      <div style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontFamily: 'var(--mono)', fontSize: 11, marginBottom: 16, color: 'var(--fg-dim)' }}>Not signed in.</p>
          <Link href="/auth" style={{ color: 'var(--accent)', fontFamily: 'var(--mono)', fontSize: 11 }}>Sign in →</Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)' }}>
      <header style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 12, padding: '12px 24px 0' }}>
        <h1 className="sr-only">Profile</h1>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          {message && <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--accent)' }}>{message}</span>}
          <button onClick={handleSave} disabled={saving}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px',
              background: 'var(--accent)', color: 'var(--on-accent)', border: 'none',
              fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', cursor: saving ? 'not-allowed' : 'pointer',
              opacity: saving ? 0.6 : 1 }}>
            <Save size={12} /> {saving ? 'SAVING...' : 'SAVE'}
          </button>
          <Link href="/settings" title="Settings" aria-label="Settings"
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
              background: 'transparent', color: 'var(--fg-dim)', border: '1px solid rgba(var(--ink-rgb), 0.08)',
              fontFamily: 'var(--mono)', fontSize: 11, cursor: 'pointer', textDecoration: 'none' }}>
            <Settings size={12} />
          </Link>
          <button onClick={handleSignOut} aria-label="Sign out" title="Sign out"
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
              background: 'transparent', color: 'var(--fg-dim)', border: '1px solid rgba(var(--ink-rgb), 0.08)',
              fontFamily: 'var(--mono)', fontSize: 11, cursor: 'pointer' }}>
            <LogOut size={12} />
          </button>
        </div>
      </header>

      <div style={{ maxWidth: 'var(--w-reading)', margin: '8px auto 0', padding: '40px 24px 80px' }}>

        <div style={{ display: 'flex', alignItems: 'center', gap: 'clamp(12px, 4vw, 24px)', marginBottom: 40 }}>
          <div style={{ flexShrink: 0 }}>
            <Avatar src={profile.avatar_url} name={profile.username || user.email} size={72} style={{ border: '2px solid rgba(var(--accent-rgb), 0.3)' }} />
          </div>
          <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            <div style={{ fontFamily: 'var(--display)', fontSize: '1.4rem', letterSpacing: '-0.02em' }}>
              {profile.username || 'unnamed'}
            </div>
            {profile.role && (
              <div style={{ fontSize: 11, color: 'var(--accent)', letterSpacing: 'var(--caps-track)', marginTop: 4, fontFamily: 'var(--mono)' }}>
                {profile.role.toUpperCase()}
              </div>
            )}
            <div style={{ fontSize: 11, marginTop: 4, fontFamily: 'var(--mono)', color: 'var(--fg-dim)' }}>{user.email}</div>
          </div>
          {user.id && (
            <Link href={`/crew/${user.id}`} target="_blank"
              style={{ marginLeft: 'auto', flexShrink: 0, minHeight: 44, display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--fg-dim)', textDecoration: 'none', letterSpacing: 'var(--caps-track)' }}
              title="View public profile">
              <ExternalLink size={12} /> PUBLIC
            </Link>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: activeTab ? 12 : 40 }}>
          {[
            { id: 'scripts', icon: <FileText size={14} />, count: stats.scripts, label: 'Scripts' },
            { id: 'projects', icon: <Film size={14} />, count: stats.projects, label: 'Projects' },
            { id: 'jobs', icon: <Briefcase size={14} />, count: stats.jobs, label: 'Jobs Posted' },
          ].map(({ id, icon, count, label }) => {
            const isTabActive = activeTab === id;
            return (
              <div key={label} onClick={() => setActiveTab(activeTab === id ? null : (id as any))}
                style={{
                  padding: 16, background: isTabActive ? 'var(--accent-dim)' : 'var(--bg-2)',
                  border: `1px solid ${isTabActive ? 'var(--accent)' : 'rgba(var(--ink-rgb), 0.06)'}`,
                  textAlign: 'center', cursor: 'pointer', transition: 'all var(--dur)',
                  borderRadius: 8
                }}
                onMouseEnter={e => { if (!isTabActive) e.currentTarget.style.borderColor = 'rgba(var(--accent-rgb), 0.3)'; }}
                onMouseLeave={e => { if (!isTabActive) e.currentTarget.style.borderColor = 'rgba(var(--ink-rgb), 0.06)'; }}>
                <div style={{ color: 'var(--accent)', marginBottom: 8, display: 'flex', justifyContent: 'center' }}>{icon}</div>
                <div style={{ fontFamily: 'var(--display)', fontSize: '1.4rem', letterSpacing: '-0.02em', color: 'var(--fg)' }}>{count}</div>
                <div style={{ fontSize: 11, letterSpacing: 'var(--caps-track)', fontFamily: 'var(--mono)', marginTop: 4, color: 'var(--fg-dim)' }}>{label.toUpperCase()}</div>
              </div>
            );
          })}
        </div>

        {activeTab && (
          <div style={{
            background: 'rgba(var(--ink-rgb), 0.01)',
            border: '1px solid rgba(var(--ink-rgb), 0.05)',
            borderRadius: 8,
            padding: 16,
            marginBottom: 40,
          }}>
            <div style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              borderBottom: '1px solid rgba(var(--ink-rgb), 0.05)', paddingBottom: 10, marginBottom: 12
            }}>
              <span style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)' }}>
                {activeTab === 'scripts' ? 'My Screenplays' : activeTab === 'projects' ? 'My Productions' : 'My Posted Jobs'}
              </span>
              <button onClick={() => setActiveTab(null)} style={{ background: 'none', border: 'none', color: 'var(--fg-dim)', cursor: 'pointer', fontSize: 11, fontFamily: 'var(--mono)', letterSpacing: 'var(--caps-track)' }}>
                [CLOSE]
              </button>
            </div>

            {activeTab === 'scripts' && (
              <div style={{ display: 'grid', gap: 8 }}>
                {scriptsList.length === 0 ? (
                  <div style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 12, color: 'var(--fg-dim)' }}>No scripts created yet.</div>
                ) : (
                  scriptsList.map(s => (
                    <PillZone key={s.id} descriptor={{ module: 'profile', title: s.title, fields: [{ label: 'Script', value: `Edited ${new Date(s.updated_at).toLocaleDateString()}` }], actions: [{ id: `open-script-${s.id}`, slot: 'edit', label: '→ Open in Write', onClick: () => router.push(`/editor?script=${s.id}`) }] }}>
                    <Link
                      href={`/editor?script=${s.id}`}
                      style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        padding: '10px 14px', background: 'rgba(var(--ink-rgb), 0.02)', border: '1px solid rgba(var(--ink-rgb), 0.04)',
                        borderRadius: 8, textDecoration: 'none', transition: 'background var(--dur)'
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.04)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.02)'}
                    >
                      <span style={{ fontFamily: 'var(--display)', fontSize: '0.95rem', color: 'var(--fg)' }}>{s.title}</span>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>
                        EDITED {new Date(s.updated_at).toLocaleDateString()}
                      </span>
                    </Link>
                    </PillZone>
                  ))
                )}
              </div>
            )}

            {activeTab === 'projects' && (
              <div style={{ display: 'grid', gap: 8 }}>
                {projectsList.length === 0 ? (
                  <div style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 12, color: 'var(--fg-dim)' }}>No projects created yet.</div>
                ) : (
                  projectsList.map(p => (
                    <PillZone key={p.id} descriptor={{ module: 'profile', title: p.title, accent: p.accent_color || undefined, fields: [{ label: 'Project', value: p.archived_at ? 'archived' : (p.status || 'production') }], actions: [{ id: `open-project-${p.id}`, slot: 'open', label: '→ Open project', onClick: () => router.push(`/projects/${p.id}`) }] }}>
                    <Link
                      href={`/projects/${p.id}`}
                      style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        padding: '10px 14px', background: 'rgba(var(--ink-rgb), 0.02)', border: '1px solid rgba(var(--ink-rgb), 0.04)',
                        borderRadius: 8, textDecoration: 'none', transition: 'background var(--dur)'
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.04)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.02)'}
                    >
                      <span style={{ fontFamily: 'var(--display)', fontSize: '0.95rem', color: 'var(--fg)', display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: p.accent_color || '#e8431a' }} />
                        {p.title}
                      </span>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--accent)', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)' }}>
                        {p.archived_at ? 'archived' : (p.status || 'production')}
                      </span>
                    </Link>
                    </PillZone>
                  ))
                )}
              </div>
            )}

            {activeTab === 'jobs' && (
              <div style={{ display: 'grid', gap: 8 }}>
                {jobsList.length === 0 ? (
                  <div style={{ fontFamily: 'var(--serif)', fontStyle: 'italic', fontSize: 12, color: 'var(--fg-dim)' }}>No jobs posted yet.</div>
                ) : (
                  jobsList.map(j => (
                    <PillZone key={j.id} descriptor={{ module: 'profile', title: j.title, fields: [{ label: 'Job', value: j.role || (j.status || 'open') }], actions: [{ id: `open-job-${j.id}`, slot: 'open', label: '→ Open jobs', onClick: () => router.push('/jobs') }] }}>
                    <Link
                      href="/jobs"
                      style={{
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                        padding: '10px 14px', background: 'rgba(var(--ink-rgb), 0.02)', border: '1px solid rgba(var(--ink-rgb), 0.04)',
                        borderRadius: 8, textDecoration: 'none', transition: 'background var(--dur)'
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.04)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.02)'}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column' }}>
                        <span style={{ fontFamily: 'var(--display)', fontSize: '0.95rem', color: 'var(--fg)' }}>{j.title}</span>
                        {j.role && <span style={{ fontSize: 11, fontFamily: 'var(--mono)', marginTop: 2, color: 'var(--fg-dim)' }}>{j.role}</span>}
                      </div>
                      <span style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>
                        {(j.status || 'OPEN').toUpperCase()}
                      </span>
                    </Link>
                    </PillZone>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        <div style={{ display: 'grid', gap: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', display: 'block', marginBottom: 8, color: 'var(--fg-dim)' }}>USERNAME</label>
              <input type="text" value={profile.username || ''} onChange={e => setProfile({ ...profile, username: e.target.value })}
                placeholder="your_handle" style={fieldStyle} />
            </div>
            <div>
              <label style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', display: 'block', marginBottom: 8, color: 'var(--fg-dim)' }}>LOCATION</label>
              <input type="text" value={profile.location || ''} onChange={e => setProfile({ ...profile, location: e.target.value })}
                placeholder="Los Angeles, CA" style={fieldStyle} />
            </div>
          </div>

          <div>
            <label htmlFor="profile-craft" style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', display: 'block', marginBottom: 8, color: 'var(--fg-dim)' }}>CRAFT</label>
            <CraftPicker id="profile-craft" label="Your craft" value={profile.role || null} onChange={(craft) => setProfile({ ...profile, role: craft })} placeholder="What do you do on a set?" noneLabel="No craft yet" />
          </div>

          <div>
            <label style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', display: 'block', marginBottom: 8, color: 'var(--fg-dim)' }}>BIO</label>
            <textarea value={profile.bio || ''} onChange={e => setProfile({ ...profile, bio: e.target.value })}
              placeholder="Tell the community about yourself, your style, what you're looking for..."
              style={{ ...fieldStyle, height: 100, resize: 'vertical' }} />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', display: 'block', marginBottom: 8, color: 'var(--fg-dim)' }}>DISCORD USERNAME</label>
              <input type="text" value={profile.discord_username || ''} onChange={e => setProfile({ ...profile, discord_username: e.target.value })}
                placeholder="handle#0000" style={fieldStyle} />
            </div>
            <div>
              <label style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', display: 'block', marginBottom: 8, color: 'var(--fg-dim)' }}>AVATAR URL</label>
              <input type="url" value={profile.avatar_url || ''} onChange={e => setProfile({ ...profile, avatar_url: e.target.value })}
                placeholder="https://..." style={fieldStyle} />
            </div>
          </div>

          <div>
            <label style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', display: 'block', marginBottom: 8, color: 'var(--fg-dim)' }}>AVAILABILITY</label>
            <div style={{ display: 'flex', gap: 12 }}>
              {['OPEN', 'BUSY'].map(s => (
                <button key={s} onClick={() => setProfile({ ...profile, status: s })}
                  style={{
                    flex: 1, padding: 12,
                    background: profile.status === s ? (s === 'OPEN' ? 'color-mix(in srgb, var(--ok) 8%, transparent)' : 'rgba(var(--accent-rgb), 0.08)') : 'transparent',
                    border: `1px solid ${profile.status === s ? (s === 'OPEN' ? 'var(--ok)' : 'var(--accent)') : 'rgba(var(--ink-rgb), 0.1)'}`,
                    color: profile.status === s ? (s === 'OPEN' ? 'var(--ok)' : 'var(--accent)') : 'var(--fg-dim)',
                    fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', cursor: 'pointer',
                  }}>
                  {s === 'OPEN' ? '● OPEN TO WORK' : '○ BUSY'}
                </button>
              ))}
            </div>
          </div>

          <AwayEditor userId={user?.id ?? null} />

          <div style={{ borderTop: '1px solid rgba(var(--ink-rgb), 0.05)', paddingTop: 20, display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link href="/portfolio/manage" style={{ fontSize: 11, letterSpacing: 'var(--caps-track)', fontFamily: 'var(--mono)', color: 'var(--fg-dim)', textDecoration: 'none' }}>
              → MANAGE PORTFOLIO
            </Link>
            <Link href="/editor" style={{ fontSize: 11, letterSpacing: 'var(--caps-track)', fontFamily: 'var(--mono)', color: 'var(--fg-dim)', textDecoration: 'none' }}>
              → OPEN EDITOR
            </Link>
            <Link href="/jobs?tab=mine" style={{ fontSize: 11, letterSpacing: 'var(--caps-track)', fontFamily: 'var(--mono)', color: 'var(--fg-dim)', textDecoration: 'none' }}>
              → MY JOBS
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
