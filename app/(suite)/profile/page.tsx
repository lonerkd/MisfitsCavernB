'use client';

import { Button } from '@/components/ui/Button';
import React, { useState, useEffect } from 'react';
import { Save, LogOut, ExternalLink, Film, FileText, Briefcase, Settings } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { getMyWork, getProfile, liveProjectCount, saveMyProfile } from '@/lib/supabase/profiles';
import { withTimeout } from '@/lib/supabase/withTimeout';
import Avatar from '@/components/ui/Avatar';
import { IconButton } from '@/components/ui/IconButton';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { useConfirm } from '@/components/ui/Confirm';
import { CraftPicker } from '@/components/crafts/CraftPicker';
import { AwayEditor } from '@/components/availability/AwayEditor';
import ProfileLoading from './loading';
import { PillZone } from '@/components/island/PillZone';
import type { PillZoneDescriptor } from '@/lib/os/PillContext';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import css from './profile.module.css';
import { usePillStage } from '@/lib/os/PillContext';
import { PlainButton } from '@/components/ui/PlainButton';

const sentence = (v: string) => v.charAt(0).toUpperCase() + v.slice(1).toLowerCase();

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
  usePillStage({ module: 'profile', title: 'Profile', fields: loading ? [] : [{ label: 'Scripts', value: `${stats.scripts}` }, { label: 'Projects', value: `${stats.projects}` }, { label: 'Jobs', value: `${stats.jobs}` }] });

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
      setMessage("Couldn't load your profile. Reload to try again.");
      setLoading(false);
    });
  }, []);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);

    let error: { message?: string } | null = null;
    try { await saveMyProfile(user.id, profile); } catch (e) { error = e as { message?: string }; }

    setSaving(false);
    setMessage(error ? `Couldn't save: ${error.message ?? 'try again'}` : 'Saved');
    setTimeout(() => setMessage(''), 3000);
  };

  const handleSignOut = async () => {
    if (!await confirm({ message: 'Sign out of The Cavern?', confirmLabel: 'Sign out', danger: false })) return;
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
      <div className={css.page}>
        <div className={css.body}>
          <p className={css.meta}>You&apos;re not signed in.</p>
          <div><Button href="/auth" variant="primary" size="md">Sign in</Button></div>
        </div>
      </div>
    );
  }

  const row = (key: string, href: string, descriptor: PillZoneDescriptor, title: React.ReactNode, meta: string) => (
    <PillZone key={key} descriptor={descriptor}>
      <Link href={href} className={css.row}>
        <span className={css.rowTitle}>{title}</span>
        <span className={css.meta}>{meta}</span>
      </Link>
    </PillZone>
  );
  const panelTitle = activeTab === 'scripts' ? 'My screenplays' : activeTab === 'projects' ? 'My productions' : 'Jobs I posted';

  return (
    <div className={css.page}>
      <header className={css.head}>
        <h1 className="sr-only">Profile</h1>
        {message && <span role="status" className={css.message}>{message}</span>}
        <Button onClick={handleSave} isLoading={saving} variant="primary" size="md" leftIcon={<Save size={16} aria-hidden />}>Save</Button>
        <Button href="/settings" variant="icon" size="md" aria-label="Settings" title="Settings"><Settings size={16} aria-hidden /></Button>
        <IconButton onClick={handleSignOut} label="Sign out"><LogOut size={16} aria-hidden /></IconButton>
      </header>

      <div className={css.body}>
        <div className={css.who}>
          <Avatar src={profile.avatar_url} name={profile.username || user.email} size={72} />
          <div className={css.whoText}>
            <div className={css.name}>{profile.username || 'unnamed'}</div>
            {profile.role && <div className={css.sub}>{profile.role}</div>}
            <div className={css.sub}>{user.email}</div>
          </div>
          {user.id && (
            <Button href={`/crew/${user.id}`} external variant="quiet" size="md" leftIcon={<ExternalLink size={16} aria-hidden />}>Public profile</Button>
          )}
        </div>

        <div className={css.counts}>
          {([
            { id: 'scripts', icon: <FileText size={16} aria-hidden />, count: stats.scripts, label: 'Scripts' },
            { id: 'projects', icon: <Film size={16} aria-hidden />, count: stats.projects, label: 'Projects' },
            { id: 'jobs', icon: <Briefcase size={16} aria-hidden />, count: stats.jobs, label: 'Jobs posted' },
          ] as const).map(({ id, icon, count, label }) => (
            <PlainButton key={id} type="button" className={css.count} aria-expanded={activeTab === id} onClick={() => setActiveTab(activeTab === id ? null : id)}>
              {icon}
              <strong>{count}</strong>
              <span>{label}</span>
            </PlainButton>
          ))}
        </div>

        {activeTab && (
          <section className={css.panel} aria-label={panelTitle}>
            <div className={css.panelHead}>
              <h2>{panelTitle}</h2>
              <Button onClick={() => setActiveTab(null)} variant="ghost" size="sm">Close</Button>
            </div>

            {activeTab === 'scripts' && (scriptsList.length === 0
              ? <p className={css.meta}>No scripts yet.</p>
              : scriptsList.map(sc => row(sc.id, `/editor?script=${sc.id}`, { module: 'profile', title: sc.title, fields: [{ label: 'Script', value: `Edited ${new Date(sc.updated_at).toLocaleDateString()}` }], actions: [{ id: `open-script-${sc.id}`, slot: 'edit', label: '→ Open in Write', onClick: () => router.push(`/editor?script=${sc.id}`) }] },
                  sc.title, `Edited ${new Date(sc.updated_at).toLocaleDateString()}`)))}

            {activeTab === 'projects' && (projectsList.length === 0
              ? <p className={css.meta}>No projects yet.</p>
              : projectsList.map(p => row(p.id, `/projects/${p.id}`, { module: 'profile', title: p.title, accent: p.accent_color || undefined, fields: [{ label: 'Project', value: p.archived_at ? 'archived' : (p.status || 'production') }], actions: [{ id: `open-project-${p.id}`, slot: 'open', label: '→ Open project', onClick: () => router.push(`/projects/${p.id}`) }] },
                  <><span className={css.dot} style={{ background: p.accent_color || 'var(--accent)' }} />{p.title}</>, sentence(p.archived_at ? 'archived' : (p.status || 'production')))))}

            {activeTab === 'jobs' && (jobsList.length === 0
              ? <p className={css.meta}>No jobs posted yet.</p>
              : jobsList.map(j => row(j.id, '/jobs', { module: 'profile', title: j.title, fields: [{ label: 'Job', value: j.role || (j.status || 'open') }], actions: [{ id: `open-job-${j.id}`, slot: 'open', label: '→ Open jobs', onClick: () => router.push('/jobs') }] },
                  <>{j.title}{j.role && <span className={css.meta}>{j.role}</span>}</>, sentence(j.status || 'open'))))}
          </section>
        )}

        <div className={css.pair}>
          <div>
            <label htmlFor="profile-username" className={css.fieldLabel}>Username</label>
            <Input id="profile-username" type="text" value={profile.username || ''} onChange={e => setProfile({ ...profile, username: e.target.value })} placeholder="your_handle" />
          </div>
          <div>
            <label htmlFor="profile-location" className={css.fieldLabel}>Location</label>
            <Input id="profile-location" type="text" value={profile.location || ''} onChange={e => setProfile({ ...profile, location: e.target.value })} placeholder="Los Angeles, CA" />
          </div>
        </div>

        <div>
          <label htmlFor="profile-craft" className={css.fieldLabel}>Craft</label>
          <CraftPicker id="profile-craft" label="Your craft" value={profile.role || null} onChange={(craft) => setProfile({ ...profile, role: craft })} placeholder="What do you do on a set?" noneLabel="No craft yet" />
        </div>

        <div>
          <label htmlFor="profile-bio" className={css.fieldLabel}>Bio</label>
          <Textarea id="profile-bio" autoResize={false} rows={4} value={profile.bio || ''} onChange={e => setProfile({ ...profile, bio: e.target.value })}
            placeholder="Tell the community about yourself, your style, what you're looking for..." />
        </div>

        <div className={css.pair}>
          <div>
            <label htmlFor="profile-discord" className={css.fieldLabel}>Discord username</label>
            <Input id="profile-discord" type="text" value={profile.discord_username || ''} onChange={e => setProfile({ ...profile, discord_username: e.target.value })} placeholder="handle#0000" />
          </div>
          <div>
            <label htmlFor="profile-avatar" className={css.fieldLabel}>Avatar link</label>
            <Input id="profile-avatar" type="url" value={profile.avatar_url || ''} onChange={e => setProfile({ ...profile, avatar_url: e.target.value })} placeholder="https://..." />
          </div>
        </div>

        <div>
          <span className={css.fieldLabel} aria-hidden>Availability</span>
          <SegmentedControl label="Availability" layoutId="profile-availability" size="lg" value={profile.status || ''}
            onChange={(status: string) => setProfile({ ...profile, status })}
            options={[{ value: 'OPEN', label: 'Open to work' }, { value: 'BUSY', label: 'Busy' }]} />
        </div>

        <AwayEditor userId={user?.id ?? null} />

        <nav aria-label="Your work" className={css.links}>
          <Button href="/portfolio/manage" variant="quiet" size="md">Manage portfolio</Button>
          <Button href="/editor" variant="quiet" size="md">Open the editor</Button>
          <Button href="/jobs?tab=mine" variant="quiet" size="md">My jobs</Button>
        </nav>
      </div>
    </div>
  );
}
