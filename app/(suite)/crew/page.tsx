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
import { TabStrip } from '@/components/ui/TabStrip';
import { FilterBar } from '@/components/ui/FilterBar';
import css from './crew.module.css';

/** Database words ("OPEN", "confirmed") as they are read: "Open", "Confirmed". */
const sentence = (v: string) => v.charAt(0).toUpperCase() + v.slice(1).toLowerCase();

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
        statusLabel: m.status ? sentence(m.status) : null,
        statusOpen: m.status === 'confirmed',
        presenceId: m.user_id ?? '',
      }))
    : crew.map(m => ({
        key: m.id,
        linkId: m.id,
        username: m.username,
        avatarUrl: m.avatar_url ?? null,
        role: m.role ?? null,
        statusLabel: m.status ? sentence(m.status) : null,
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
    <div className={css.page}>
      <h1 className="sr-only">Crew directory</h1>
      <div className={css.body}>
        {activeProject && (
          <TabStrip
            className={css.tabs}
            label="Whose crew"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'all', label: 'All talent' },
              { value: 'project', label: `${activeProject.title} crew`, title: `${activeProject.title} crew` },
            ]}
          />
        )}

        {mode === 'all' && (
          <>
            {/* One compact row, like the Projects board: search, then who's free. */}
            <div role="search" aria-label="Crew" className={css.filters}>
              <SearchField value={search} onChange={setSearch} label="Search crew" placeholder="Search by name, skill, bio…" />
              <FilterBar groups={[{ name: 'Availability', value: availFilter, onChange: setAvailFilter, options: [
                { value: 'all', label: 'All' }, { value: 'OPEN', label: 'Open' }, { value: 'BUSY', label: 'Busy' },
              ] }]} />
            </div>
            <div className={css.craft}>
              <CraftPicker label="Filter by craft" value={roleFilter === 'All' ? null : roleFilter} onChange={(craft) => setRoleFilter(craft ?? 'All')} noneLabel="Any craft" />
            </div>
          </>
        )}

        {loading ? (
          <div className={css.grid}>
            {[0, 1, 2, 3, 4, 5].map(i => (
              <div key={i} className={`${css.card} ${css.ghost}`}>
                <div className={css.top}>
                  <Skeleton height={44} width={44} radius="full" />
                  <div className={css.who}>
                    <Skeleton height={12} width="60%" radius="xs" style={{ marginBottom: 8 }} />
                    <Skeleton height={8} width="40%" radius="xs" />
                  </div>
                </div>
                <Skeleton height={10} width="100%" radius="xs" />
                <Skeleton height={10} width="80%" radius="xs" />
              </div>
            ))}
          </div>
        ) : loadError ? (
          <EmptyState
            icon={<User size={28} />}
            title={mode === 'project' ? "Couldn't load this project's crew" : "Couldn't load the crew directory"}
            subtitle={loadError}
            action={<Button onClick={retry} variant="primary" size="md" style={{ marginTop: 16 }}>Retry</Button>}
          />
        ) : displayList.length === 0 ? (
          <EmptyState
            icon={<User size={28} />}
            title={mode === 'project' ? 'No crew on this project yet' : 'No crew members found'}
            subtitle={mode === 'project' ? 'Recruit from Studio or accept a job application.' : 'Try other words or filters.'}
            action={mode === 'project' ? (
              <div className={css.actions}>
                <Button href="/studio?tab=production&view=crew" variant="primary" size="md">Recruit in Studio</Button>
                <Button href="/jobs" variant="quiet" size="md">Post a role</Button>
              </div>
            ) : (search || roleFilter !== 'All' || availFilter !== 'all') ? (
              <Button variant="quiet" size="md" style={{ marginTop: 16 }} onClick={() => { setSearch(''); setRoleFilter('All'); setAvailFilter('all'); }}>Clear filters</Button>
            ) : undefined}
          />
        ) : (
          <div className={css.grid}>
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
    <div className={canReport ? `${css.wrap} ${css.reportable}` : css.wrap}>
    <Link href={`/crew/${member.linkId}`} className={css.cardLink}>
      <div className={css.card}>
        <div className={css.top}>
          <div className={css.face}>
            <Avatar src={member.avatarUrl} name={member.username} size={44} />
            {online && <span title="Online now" className={css.online} />}
          </div>
          <div className={css.who}>
            <div className={css.name}>{member.username}</div>
            {member.role && <div className={css.meta}>{member.role}</div>}
          </div>
          {member.statusLabel && (
            <span className={member.statusOpen ? `${css.status} ${css.statusOpen}` : css.status}>{member.statusLabel}</span>
          )}
        </div>

        {member.bio && <p className={css.bio}>{member.bio}</p>}

        {(member.location || member.discord) && (
          <div className={css.foot}>
            {member.location && <div className={css.meta}>{member.location}</div>}
            {member.discord && <div className={css.meta}>Discord: {member.discord}</div>}
          </div>
        )}
      </div>
    </Link>
    {canReport && <div className={css.report}><ReportButton kind="profile" targetId={member.linkId} /></div>}
    </div>
    </PillZone>
  );
}
