'use client';

import { useJobsBoard } from '@/lib/jobs/useJobsBoard';
import { useState } from 'react';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { Search, Plus, Briefcase } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence } from 'framer-motion';
import GrainOverlay from '@/components/ui/GrainOverlay';
import EmptyState from '@/components/ui/EmptyState';
import { usePillStage } from '@/lib/os/PillContext';
import { useProject } from '@/lib/os';
import { rateTypeOf, RATE_TYPE_OPTIONS, type JobRateType } from '@/lib/supabase/jobs';
import { useCrafts } from '@/lib/crafts/crafts';
import { JobsFilter } from '@/components/jobs/JobsFilter';
import { PostModal } from '@/components/jobs/PostModal';
import { JobCard, MyJobCard } from '@/components/jobs/JobCards';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';

export default function JobsPage() {
  const { activeProject } = useProject();
  const searchParams = useSearchParams();
  const { jobs, myJobs, loading, slow, loadError, user, applied, myApps, loadJobs, reloadAfterPost, handleApply, handleCloseJob } = useJobsBoard();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [rateFilter, setRateFilter] = useState<'' | JobRateType>('');
  const { crafts, byName: craftByName } = useCrafts();
  const [showPost, setShowPost] = useState(() => !!(searchParams.get('title') || searchParams.get('role')));
  const [tab, setTab] = useState<'open' | 'mine'>('open');

  const prefillTitle = searchParams.get('title') || '';
  const prefillRole = searchParams.get('role') || '';
  const prefillDescription = searchParams.get('description') || '';
  const prefillCharacter = searchParams.get('character') || '';
  // Arriving with a role to post (from casting or a project) opens the form.
  useOnChange(prefillTitle || prefillRole ? `${prefillTitle}\u0000${prefillRole}` : '', (k) => { if (k) setShowPost(true); });

  const filtered = jobs.filter(j => {
    const q = search.toLowerCase();
    const matchSearch = !q || j.title.toLowerCase().includes(q) || j.description?.toLowerCase().includes(q);
    const matchRole = !roleFilter || j.role === roleFilter;
    const matchRate = !rateFilter || rateTypeOf(j) === rateFilter;
    return matchSearch && matchRole && matchRate;
  });

  usePillStage(
    {
      module: 'portfolio',
      title: tab === 'mine' ? 'My Jobs' : 'Jobs Board',
      accent: '#8b5cf6',
      fields: [
        { label: 'Open', value: `${jobs.length}`, color: 'var(--jobs-text)' },
        ...(roleFilter || rateFilter ? [{ label: 'Shown', value: `${filtered.length}` }] : []),
        ...(user ? [{ label: 'Mine', value: `${myJobs.length}` }] : []),
      ],
      actions: user ? [
        { id: 'post-job', slot: 'create', label: '+ Post Position', onClick: () => setShowPost(true) },
      ] : [],
    }
  );

  // The filter lists the crafts that have postings, in the crafts list's order.
  const roleCounts = jobs.reduce<Record<string, number>>((acc, j) => { acc[j.role] = (acc[j.role] ?? 0) + 1; return acc; }, {});
  const postedCrafts = [...crafts.filter((c) => roleCounts[c.name]).map((c) => c.name), ...Object.keys(roleCounts).filter((r) => !craftByName.has(r))];
  // …and the rate shapes that have postings (J2: the board filters by unit).
  const rateCounts = jobs.reduce<Record<JobRateType, number>>((acc, j) => { const t = rateTypeOf(j); acc[t] = (acc[t] ?? 0) + 1; return acc; }, { hourly: 0, daily: 0, fixed: 0 });
  const postedRateTypes = RATE_TYPE_OPTIONS.filter((o) => rateCounts[o.value] > 0);

  return (
    <div style={{ background: 'var(--bg)', color: 'var(--fg)', minHeight: '100vh' }}>
      <h1 className="sr-only">Jobs</h1>
      <GrainOverlay />

      <nav className="mc-jobs-top" aria-label="Jobs" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', padding: '12px 28px 0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {user && (
            <SegmentedControl label="Jobs view" layoutId="jobs-tab-pill" value={tab} onChange={setTab}
              options={[{ value: 'open', label: 'Open' }, { value: 'mine', label: `My Jobs${myJobs.length > 0 ? ` · ${myJobs.length}` : ''}` }]} />
          )}

          {user && (
            <Button size="sm" style={{ fontSize: 'max(11px, var(--mc-min-font, 0px))' }} onClick={() => setShowPost(true)} leftIcon={<Plus size={11} strokeWidth={2.5} />}>
              Post<span className="mc-hide-phone">&nbsp;Job</span>
            </Button>
          )}
        </div>
      </nav>

      <div className="mc-jobs-body" style={{ paddingTop: 0, display: 'flex', minHeight: '100vh' }}>

        <JobsFilter
          loading={loading} total={jobs.length}
          roles={postedCrafts} roleCounts={roleCounts} craftByName={craftByName} roleFilter={roleFilter} onRole={setRoleFilter}
          rateTypes={postedRateTypes} rateCounts={rateCounts} rateFilter={rateFilter} onRate={setRateFilter}
        />

        <div style={{ flex: 1, padding: '32px 32px 100px', maxWidth: 800 }}>

          {tab === 'open' && (
            <>
              <div style={{ position: 'relative', marginBottom: 28 }}>
                <Search size={13} color="rgba(var(--fg-rgb), 0.25)" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Search positions…"
                  style={{
                    width: '100%', padding: '12px 16px 12px 38px',
                    background: 'rgba(var(--ink-rgb), 0.03)',
                    border: '1px solid rgba(var(--ink-rgb), 0.07)',
                    borderRadius: 14, color: 'var(--fg)',
                    fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)',
                    outline: 'none', boxSizing: 'border-box',
                    transition: 'border-color 0.2s',
                  }}
                  onFocus={e => (e.currentTarget.style.borderColor = 'rgba(139,92,246,0.4)')}
                  onBlur={e => (e.currentTarget.style.borderColor = 'rgba(var(--ink-rgb), 0.07)')}
                />
              </div>

              {loading ? (
                <div role="status" aria-busy="true" aria-label="Loading job listings" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {slow && <p style={{ margin: 0, fontSize: 12, color: 'var(--fg-muted)' }}>Still loading. The connection may be slow.</p>}
                  {[0, 1, 2].map(i => (
                    <div key={i} style={{ padding: 24, background: 'var(--bg-2)', border: '1px solid rgba(var(--ink-rgb), 0.06)', borderRadius: 14, height: 120 }}>
                      <div className="skeleton" style={{ width: 120, height: 14, borderRadius: 4, marginBottom: 16 }} />
                      <div className="skeleton" style={{ width: '40%', height: 10, borderRadius: 4, marginBottom: 8 }} />
                      <div className="skeleton" style={{ width: '30%', height: 10, borderRadius: 4 }} />
                    </div>
                  ))}
                </div>
              ) : loadError ? (
                <EmptyState
                  icon={<Briefcase size={28} />}
                  title="Couldn't load job listings"
                  subtitle={loadError}
                  action={<button onClick={loadJobs} style={{ marginTop: 16, padding: '8px 20px', background: 'var(--accent)', color: 'var(--on-accent)', border: 'none', borderRadius: 8, fontFamily: 'var(--mono)', fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>Retry</button>}
                />
              ) : filtered.length === 0 && jobs.length > 0 ? (
                <EmptyState
                  icon={<Briefcase size={28} />}
                  title="No role matches"
                  subtitle={`${jobs.length} open role${jobs.length === 1 ? '' : 's'} — none for this search, craft or rate.`}
                  action={
                    <button onClick={() => { setSearch(''); setRoleFilter(''); setRateFilter(''); }} style={{
                      padding: '10px 22px', borderRadius: 9999,
                      background: 'rgba(139,92,246,0.15)', border: '1px solid rgba(139,92,246,0.3)',
                      color: 'var(--violet)', cursor: 'pointer',
                      fontFamily: 'var(--mono)', fontSize: 'max(8.5px, var(--mc-min-font, 0px))', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)',
                    }}>
                      Show every role
                    </button>
                  }
                />
              ) : filtered.length === 0 ? (
                <EmptyState
                  icon={<Briefcase size={28} />}
                  title="No open positions"
                  subtitle="Post the first role."
                  action={user && (
                    <button onClick={() => setShowPost(true)} style={{
                      padding: '10px 22px', borderRadius: 9999,
                      background: 'rgba(139,92,246,0.15)', border: '1px solid rgba(139,92,246,0.3)',
                      color: 'var(--jobs-text)', cursor: 'pointer',
                      fontFamily: 'var(--mono)', fontSize: 'max(8.5px, var(--mc-min-font, 0px))', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)',
                    }}>
                      Post the first one
                    </button>
                  )}
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {filtered.map((job, i) => (
                    <JobCard key={job.id} job={job} onApply={handleApply} applied={applied[job.id]} index={i} />
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'mine' && !user && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '80px 20px', textAlign: 'center' }}>
              <Briefcase size={40} style={{ color: 'var(--fg-dim)', marginBottom: 20 }} />
              <div style={{ fontFamily: 'var(--display)', fontSize: '1.3rem', letterSpacing: '-0.02em', marginBottom: 8 }}>MY JOBS</div>
              <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)', letterSpacing: 'var(--caps-track)', marginBottom: 24 }}>Sign in to view your saved jobs and applications</div>
              <Link href="/auth" style={{ padding: '10px 24px', background: 'var(--accent)', color: 'var(--on-accent)', textDecoration: 'none', fontFamily: 'var(--mono)', fontSize: 'max(9px, var(--mc-min-font, 0px))', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', fontWeight: 600, borderRadius: 20 }}>Sign In</Link>
            </div>
          )}

          {tab === 'mine' && user && (
            <>
              {myJobs.length === 0 ? (
                <EmptyState
                  icon={<Briefcase size={28} />}
                  title="No positions posted yet"
                  action={
                    <button onClick={() => setShowPost(true)} style={{
                      padding: '10px 22px', borderRadius: 9999,
                      background: 'rgba(139,92,246,0.15)', border: '1px solid rgba(139,92,246,0.3)',
                      color: 'var(--jobs-text)', cursor: 'pointer',
                      fontFamily: 'var(--mono)', fontSize: 'max(8.5px, var(--mc-min-font, 0px))', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)',
                    }}>
                      Post your first position
                    </button>
                  }
                />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {myJobs.map((job, i) => (
                    <MyJobCard key={job.id} job={job} onClose={handleCloseJob} index={i} />
                  ))}
                </div>
              )}
              <h2 style={{ fontFamily: 'var(--mono)', fontSize: 'max(9px, var(--mc-min-font, 0px))', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-muted)', fontWeight: 400, margin: '32px 0 12px' }}>
                Applied to · {myApps.length}
              </h2>
              {myApps.length === 0 ? (
                <p style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)' }}>
                  Nothing yet. <button type="button" onClick={() => setTab('open')} style={{ background: 'none', border: 'none', padding: 0, color: 'var(--fg)', textDecoration: 'underline', cursor: 'pointer', font: 'inherit' }}>Browse open roles</button>
                </p>
              ) : (
                <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {myApps.filter((a) => a.jobs).map((a) => (
                    <li key={a.jobs!.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderRadius: 14, border: '1px solid rgba(var(--ink-rgb), 0.06)', background: 'var(--glass)' }}>
                      <Link href={`/jobs/${a.jobs!.id}`} style={{ flex: 1, minWidth: 0, color: 'var(--fg)', textDecoration: 'none', fontFamily: 'var(--mono)', fontSize: 11 }}>
                        {a.jobs!.title}
                        <span style={{ color: 'var(--fg-muted)' }}> · {a.jobs!.role}{a.jobs!.projects?.title ? ` · ${a.jobs!.projects.title}` : ''}{a.jobs!.status === 'closed' ? ' · closed' : ''}</span>
                      </Link>
                      <span style={{
                        fontFamily: 'var(--mono)', fontSize: 'max(8.5px, var(--mc-min-font, 0px))', letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', padding: '4px 10px', borderRadius: 9999,
                        color: a.status === 'accepted' ? 'var(--ok)' : a.status === 'rejected' ? 'var(--danger)' : 'var(--fg-muted)',
                        border: '1px solid rgba(var(--ink-rgb), 0.1)',
                      }}>{a.status === 'accepted' ? 'Accepted' : a.status === 'rejected' ? 'Not selected' : 'Pending'}</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </div>

      <AnimatePresence>
        {showPost && user && (
          <PostModal
            onClose={() => setShowPost(false)}
            onCreated={reloadAfterPost}
            userId={user.id}
            projectId={activeProject?.id ?? null}
            projectTitle={activeProject?.title ?? null}
            initialTitle={prefillTitle}
            initialRole={prefillRole}
            initialDescription={prefillDescription}
            initialCharacter={prefillCharacter}
          />
        )}
      </AnimatePresence>

      <style>{`
        input::placeholder, textarea::placeholder { color: rgba(var(--fg-rgb), 0.18); }
        input[type=number]::-webkit-inner-spin-button { -webkit-appearance: none; }
      `}</style>
    </div>
  );
}
