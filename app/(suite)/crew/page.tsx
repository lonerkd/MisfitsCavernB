'use client';

import { Button } from '@/components/ui/Button';
import React, { useState, useEffect } from 'react';
import { User } from 'lucide-react';
import { SearchField } from '@/components/ui/SearchField';
import Link from 'next/link';
import { ReportButton } from '@/components/ui/ReportButton';
import EmptyState from '@/components/ui/EmptyState';
import Avatar from '@/components/ui/Avatar';
import { useOnlinePresence } from '@/lib/hooks/usePresence';
import { useProject } from '@/lib/os';
import { usePillStage } from '@/lib/os/PillContext';
import { getProjectCrew, type CrewMember } from '@/lib/supabase/crew-management';
import { listDirectory, type Profile } from '@/lib/supabase/profiles';
import { awaitOSUser } from '@/lib/os';
import { CraftPicker } from '@/components/crafts/CraftPicker';
import { useLoad } from '@/lib/hooks/useLoad';
import { Skeleton } from '@/components/ui/Skeleton';
import { PillZone } from '@/components/island/PillZone';
import { useRouter } from 'next/navigation';

const NEXT_BTN: React.CSSProperties = { display: 'inline-block', padding: '8px 16px', background: 'var(--accent)', color: 'var(--on-accent)', border: 'none', borderRadius: 8, fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', cursor: 'pointer', fontWeight: 600, textDecoration: 'none' };


type DisplayMember = {
  key: string;
  linkId: string;
  username: string;
  avatarUrl: string | null;
  role: string | null;
  statusLabel: string | null;
  statusOpen: boolean;
  presenceId: string;
  bio?: string | null;
  location?: string | null;
  discord?: string | null;
};

const NO_PROFILES: Profile[] = [];
const NO_MEMBERS: CrewMember[] = [];

export default function CrewPage() {
  const { activeProject } = useProject();

  const [modeChoice, setMode] = useState<'all' | 'project'>('all');

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [availFilter, setAvailFilter] = useState<'all' | 'OPEN' | 'BUSY'>('all');
  const [viewerId, setViewerId] = useState<string | null>(null);
  const onlineIds = useOnlinePresence(viewerId);

  useEffect(() => {
    awaitOSUser().then((user) => setViewerId(user?.id ?? null));
  }, []);

  // The project tab needs a project; without one it shows everyone.
  const mode = modeChoice === 'project' && !activeProject ? 'all' : modeChoice;

  useEffect(() => {
    const handler = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(handler);
  }, [search]);

  const loadCrew = () => listDirectory({ search: debouncedSearch, role: roleFilter, availability: availFilter });

  // The directory, or the active project's crew — whichever is showing.
  const projectId = mode === 'project' ? activeProject?.id ?? null : null;
  const listed = useLoad(
    projectId ? `project:${projectId}` : `directory:${roleFilter}:${availFilter}:${debouncedSearch}`,
    async () => (projectId ? { projectCrew: await getProjectCrew(projectId) } : { crew: await loadCrew() }),
  );
  const crew = listed.data?.crew ?? NO_PROFILES;
  const projectCrew = listed.data?.projectCrew ?? NO_MEMBERS;
  const loading = listed.loading;
  const loadError = listed.error
    ? (listed.error as { message?: string }).message || (projectId ? 'Failed to load project crew' : 'Failed to load crew directory')
    : null;
  useEffect(() => { if (listed.error) console.error(listed.error); }, [listed.error]);
  const retry = listed.reload;

  const displayList: DisplayMember[] = mode === 'project'
    ? projectCrew.map(m => ({
        key: m.id,
        linkId: m.user_id ?? '',
        username: m.username || 'Unknown',
        avatarUrl: m.avatar_url ?? null,
        role: m.role,
        statusLabel: m.status ? m.status.toUpperCase() : null,
        statusOpen: m.status === 'confirmed',
        presenceId: m.user_id ?? '',
      }))
    : crew.map(m => ({
        key: m.id,
        linkId: m.id,
        username: m.username,
        avatarUrl: m.avatar_url ?? null,
        role: m.role ?? null,
        statusLabel: m.status ?? null,
        statusOpen: m.status === 'OPEN',
        presenceId: m.id,
        bio: m.bio,
        location: m.location,
        discord: m.discord_username,
      }));

  // Crew describes itself to the island, like Jobs and the other first-class
  // places do: without a stage the island only had the route table's fallback
  // for this page — a name and a borrowed link — so Crew sat outside the
  // suite's routing while every place around it was in it.
  usePillStage({
    module: 'crew',
    title: 'Crew',
    accent: '#10b981',
    fields: mode === 'project'
      ? [{ label: 'On this project', value: `${projectCrew.length}` }]
      : [
          { label: 'Shown', value: `${displayList.length}` },
          { label: 'Open to work', value: `${displayList.filter((m) => m.statusOpen).length}` },
        ],
  });

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)' }}>
      <header style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 12, padding: '12px 24px 0' }}>
        <h1 className="sr-only">Crew directory</h1>
      </header>

      <div style={{ padding: 24, maxWidth: 'var(--w-content)', margin: '8px auto 0' }}>
        {activeProject && (
          // A long project name ellipsizes in its tab instead of pushing the switch off a phone screen.
          <div style={{ display: 'inline-flex', maxWidth: '100%', gap: 4, marginBottom: 20, padding: 4, background: 'rgba(var(--ink-rgb), 0.04)', borderRadius: 8, border: '1px solid var(--hairline)' }}>
            {([
              { id: 'all' as const, label: 'ALL TALENT' },
              { id: 'project' as const, label: `${activeProject.title.toUpperCase()} CREW` },
            ]).map(t => (
              <button
                key={t.id}
                onClick={() => setMode(t.id)}
                title={t.label}
                style={{
                  padding: '6px 12px', borderRadius: 8, border: 'none', cursor: 'pointer',
                  minWidth: 0, flexShrink: t.id === 'all' ? 0 : 1, overflow: 'hidden', textOverflow: 'ellipsis',
                  fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', whiteSpace: 'nowrap',
                  background: mode === t.id ? 'var(--accent)' : 'transparent',
                  color: mode === t.id ? 'var(--bg)' : 'var(--fg-dim)',
                  transition: 'background var(--dur), color var(--dur)',
                }}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {mode === 'all' && (
          <>
            {/* One compact row, like the Projects board: search, then who's free. */}
            <div role="search" aria-label="Crew" style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
              <SearchField value={search} onChange={setSearch} label="Search crew" placeholder="Search by name, skill, bio…" />
              <div role="group" aria-label="Availability" style={{ display: 'flex', gap: 6 }}>
                {(['all', 'OPEN', 'BUSY'] as const).map(a => (
                  <button key={a} type="button" aria-pressed={availFilter === a} onClick={() => setAvailFilter(a)}
                    style={{ minHeight: 40, borderRadius: 8, padding: '8px 12px', background: availFilter === a ? (a === 'OPEN' ? 'color-mix(in srgb, var(--ok) 12%, transparent)' : a === 'BUSY' ? 'rgba(var(--accent-rgb), 0.12)' : 'rgba(var(--ink-rgb), 0.08)') : 'transparent', border: `1px solid ${availFilter === a ? (a === 'OPEN' ? 'var(--ok)' : a === 'BUSY' ? 'var(--accent)' : 'rgba(var(--ink-rgb), 0.3)') : 'rgba(var(--ink-rgb), 0.1)'}`, color: availFilter === a ? (a === 'OPEN' ? 'var(--ok)' : a === 'BUSY' ? 'var(--accent)' : 'var(--fg)') : 'var(--fg-dim)', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    {a === 'all' ? 'ALL' : a}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ marginBottom: 24, maxWidth: 360 }}>
              <CraftPicker label="Filter by craft" value={roleFilter === 'All' ? null : roleFilter} onChange={(craft) => setRoleFilter(craft ?? 'All')} noneLabel="Any craft" />
            </div>
          </>
        )}

        {loading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20 }}>
            {[0, 1, 2, 3, 4, 5].map(i => (
              <div key={i} style={{ padding: 24, background: 'var(--bg-2)', border: '1px solid var(--hairline)', borderRadius: 14, height: 160 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <Skeleton height={44} width={44} radius="full" />
                  <div style={{ flex: 1 }}>
                    <Skeleton height={12} width="60%" radius="xs" style={{ marginBottom: 6 }} />
                    <Skeleton height={8} width="40%" radius="xs" />
                  </div>
                </div>
                <Skeleton height={10} width="100%" radius="xs" style={{ marginBottom: 8 }} />
                <Skeleton height={10} width="80%" radius="xs" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <EmptyState
            icon={<User size={28} />}
            title={mode === 'project' ? "Couldn't load this project's crew" : "Couldn't load the crew directory"}
            subtitle={loadError}
            action={<Button onClick={retry} variant="primary" size="sm" style={{ marginTop: 16 }}>Retry</Button>}
          />
        ) : displayList.length === 0 ? (
          <EmptyState
            icon={<User size={28} />}
            title={mode === 'project' ? 'No crew on this project yet' : 'No crew members found'}
            subtitle={mode === 'project' ? 'Recruit from Studio or accept a job application.' : 'Try other words or filters.'}
            action={mode === 'project' ? (
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                <Link href="/studio?tab=production&view=crew" style={NEXT_BTN}>Recruit in Studio</Link>
                <Link href="/jobs" style={{ ...NEXT_BTN, background: 'transparent', color: 'var(--fg)', border: '1px solid rgba(var(--ink-rgb), 0.18)' }}>Post a role</Link>
              </div>
            ) : (search || roleFilter !== 'All' || availFilter !== 'all') ? (
              <button type="button" style={NEXT_BTN} onClick={() => { setSearch(''); setRoleFilter('All'); setAvailFilter('all'); }}>Clear filters</button>
            ) : undefined}
          />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20 }}>
            {displayList.map(member => (
              <CrewCard key={member.key} member={member} online={onlineIds.has(member.presenceId)} canReport={!!viewerId && !!member.linkId && member.linkId !== viewerId} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CrewCard({ member, online, canReport }: { member: DisplayMember; online: boolean; canReport: boolean }) {
  const router = useRouter();
  return (
    <PillZone descriptor={{ module: 'crew', title: member.username, fields: [{ label: 'Craft', value: member.role || 'Crew' }, { label: 'Status', value: online ? 'Online' : (member.statusLabel || '—'), color: online ? 'var(--ok)' : undefined }], actions: [
      { id: `open-crew-${member.linkId}`, slot: 'open', label: '→ Open profile', onClick: () => router.push(`/crew/${member.linkId}`) },
      { id: `message-crew-${member.linkId}`, slot: 'people', label: '→ Message in Lounge', onClick: () => router.push('/lounge') },
    ] }}>
    <div style={{ position: 'relative', height: '100%' }}>
    <Link href={`/crew/${member.linkId}`} style={{ textDecoration: 'none', color: 'inherit' }}>
      <div style={{
        padding: 24, background: 'var(--bg-2)',
        border: '1px solid var(--hairline)', transition: 'all var(--dur)', height: '100%',
        borderRadius: 14,
      }}
        onMouseEnter={e => {
          e.currentTarget.style.borderColor = 'rgba(var(--accent-rgb), 0.3)';
          e.currentTarget.style.transform = 'translateY(-2px)';
          e.currentTarget.style.boxShadow = '0 12px 40px rgba(var(--scrim-rgb), 0.6), 0 0 28px rgba(var(--accent-rgb), 0.06)';
        }}
        onMouseLeave={e => {
          e.currentTarget.style.borderColor = 'rgba(var(--ink-rgb), 0.06)';
          e.currentTarget.style.transform = 'translateY(0)';
          e.currentTarget.style.boxShadow = 'none';
        }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <Avatar src={member.avatarUrl} name={member.username} size={44} />
            {online && (
              <span title="Online now" style={{ position: 'absolute', bottom: 0, right: 0, width: 11, height: 11, borderRadius: '50%', background: 'var(--success)', border: '2px solid var(--bg-2)', boxShadow: '0 0 6px rgba(var(--ok-rgb), 0.8)' }} />
            )}
          </div>
          <div>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 12, fontWeight: 'bold' }}>{member.username}</div>
            {member.role && <div style={{ fontSize: 11, color: 'var(--accent)', letterSpacing: 'var(--caps-track)', marginTop: 2 }}>{member.role.toUpperCase()}</div>}
          </div>
          {member.statusLabel && (
            <div style={{ marginLeft: 'auto' }}>
              <span style={{
                fontSize: 11, padding: '2px 8px',
                border: `1px solid ${member.statusOpen ? 'var(--ok)' : '#666'}`,
                color: member.statusOpen ? 'var(--ok)' : 'var(--fg-dim)',
                fontFamily: 'var(--mono)'
              }}>
                {member.statusLabel}
              </span>
            </div>
          )}
        </div>

        {member.bio && (
          <p style={{ fontSize: 12, lineHeight: 1.5, marginBottom: 12, color: 'var(--fg-dim)' }}>{member.bio}</p>
        )}

        {(member.location || member.discord) && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
            {member.location && (
              <div style={{ fontSize: 11, color: 'var(--fg-dim)' }}>{member.location}</div>
            )}
            {member.discord && (
              <div style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--fg-dim)' }}>
                Discord: {member.discord}
              </div>
            )}
          </div>
        )}
      </div>
    </Link>
    {canReport && <div style={{ position: 'absolute', right: 12, bottom: 12 }}><ReportButton kind="profile" targetId={member.linkId} /></div>}
    </div>
    </PillZone>
  );
}
