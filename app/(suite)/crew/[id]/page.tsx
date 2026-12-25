'use client';

import { Button } from '@/components/ui/Button';
import { PanelLoading } from '@/components/ui/Loading';
import { ReportButton } from '@/components/ui/ReportButton';
import React, { useState, useEffect, useEffectEvent } from 'react';
import { MapPin, MessageSquare, Film, User } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { getPortfolioProjects, hasPortfolioPage } from '@/lib/supabase/portfolio';
import { pagePath } from '@/lib/portfolio/page-setting';
import EmptyState from '@/components/ui/EmptyState';
import { addCreditToPortfolio, getPersonCredits, groupByProject, type ProjectCredits } from '@/lib/credits';
import { useToast } from '@/components/ui/Toast';
import { useOnlinePresence } from '@/lib/hooks/usePresence';
import { getProfile, type Profile } from '@/lib/supabase/profiles';
import { videoEmbed } from '@/lib/studio/media-kind';

const thumbOf = (p: { cover_url?: string | null; portfolio_media: { thumbnail_url?: string | null; url: string }[] }) => p.cover_url || portfolioThumb(p.portfolio_media[0]);
const portfolioThumb = (m?: { thumbnail_url?: string | null; url: string } | null) =>
  !m ? null : m.thumbnail_url || videoEmbed(m.url)?.thumbnail || (/\.(png|jpe?g|gif|webp|avif)(\?|$)/i.test(m.url) ? m.url : null);
import Avatar from '@/components/ui/Avatar';
import { awaitOSUser } from '@/lib/os';
import css from './member.module.css';

interface MediaItem {
  id: string;
  title: string;
  media_type: string;
  url: string;
  thumbnail_url?: string;
}

interface PortfolioProject {
  cover_url?: string | null;
  id: string;
  user_id: string;
  title: string;
  share_token: string;
  portfolio_media: MediaItem[];
}

export default function CrewMemberPage() {
  const params = useParams();
  const id = params?.id as string;

  const [profile, setProfile] = useState<Profile | null>(null);
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [credits, setCredits] = useState<ProjectCredits[]>([]);
  const [adding, setAdding] = useState<string | null>(null);
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [hasPage, setHasPage] = useState(false);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const onlineIds = useOnlinePresence(viewerId);
  const isOnline = !!profile && onlineIds.has(profile.id);

  useEffect(() => {
    awaitOSUser().then((user) => setViewerId(user?.id ?? null));
  }, []);

  const reportError = useEffectEvent((message: string) => toast(message, 'error'));

  useEffect(() => {
    if (!id) return;

    const load = async () => {
      setLoading(true);
      try {
        const profileData = await getProfile(id);
        if (!profileData) {
          setNotFound(true);
          return;
        }

        setProfile(profileData);
        hasPortfolioPage(profileData.username).then(setHasPage).catch(() => setHasPage(false));

        const projectData = await getPortfolioProjects(id).catch(() => {
          reportError('Could not load their portfolio.');
          return [];
        });
        setProjects((projectData as unknown as PortfolioProject[]) || []);

        getPersonCredits(id).then((rows) => setCredits(groupByProject(rows))).catch(() => setCredits([]));
      } catch (err) {

        console.error('Failed to load crew member:', err);
        setNotFound(true);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [id]);

  // ── Loading state ────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className={css.page}>
        <PanelLoading label="Loading the profile" minHeight={320} />
      </div>
    );
  }

  // ── Not found state ──────────────────────────────────────────────────────────
  if (notFound || !profile) {
    return (
      <div className={css.page}>
        <div className={css.missing}>
          <User size={40} aria-hidden />
          <h1>Profile not found</h1>
          <p>This crew member doesn&apos;t exist or has been removed.</p>
          <Button href="/crew" variant="quiet" size="md">Back to crew</Button>
        </div>
      </div>
    );
  }

  // ── Helpers ──────────────────────────────────────────────────────────────────
  const totalClips = projects.reduce((sum, p) => sum + (p.portfolio_media?.length || 0), 0);
  const joinYear = profile.created_at ? new Date(profile.created_at).getFullYear() : null;
  const open = profile.status === 'OPEN';

  // ── Full profile ─────────────────────────────────────────────────────────────
  return (
    <div className={css.page}>
      {hasPage && (
        <header className={css.head}>
          <Button href={pagePath(profile.username)} variant="quiet" size="md">Public page</Button>
        </header>
      )}

      <div className={css.body}>

        {/* ── Hero Block ───────────────────────────────────────────────────────── */}
        <div className={css.hero}>
          <Avatar src={profile.avatar_url} name={profile.username} size={80} />
          <div className={css.who}>
            <h1>{profile.username}</h1>
            <div className={css.facts}>
              {profile.role && <span>{profile.role}</span>}
              {profile.status && <span className={open ? `${css.status} ${css.statusOpen}` : css.status}>{open ? 'Open to work' : 'Busy'}</span>}
              {isOnline && <span className={css.fact}><span className={css.online} />Online now</span>}
              {profile.location && <span className={css.fact}><MapPin size={12} aria-hidden />{profile.location}</span>}
              {profile.discord_username && <span className={css.fact}><MessageSquare size={12} aria-hidden />{profile.discord_username}</span>}
              {joinYear && <span>Member since {joinYear}</span>}
            </div>
            {viewerId && viewerId !== profile.id && <ReportButton kind="profile" targetId={profile.id} label="Report" />}
          </div>
        </div>

        {/* ── Bio ──────────────────────────────────────────────────────────────── */}
        {profile.bio && (
          <section className={css.section} aria-labelledby="about-title">
            <h2 id="about-title">About</h2>
            <p className={css.bio}>{profile.bio}</p>
          </section>
        )}

        {/* ── Credits: from the work itself (crew, cast, films made) ─────────────── */}
        {credits.length > 0 && (
          <section aria-labelledby="credits-title" className={css.section}>
            <h2 id="credits-title">
              Credits · {credits.length}
            </h2>
            <ul className={css.credits}>
              {credits.map((c) => (
                <li key={c.project_id} className={css.credit} style={c.accent_color ? { borderLeftColor: c.accent_color } : undefined}>
                  <div className={css.creditText}>
                    <div className={css.creditTitle}>
                      {c.title}{c.year ? <span className={css.meta}> ({c.year})</span> : null}
                    </div>
                    <div className={css.meta}>
                      {c.labels.join(' · ')}{c.project_type ? ` · ${c.project_type}` : ''}
                    </div>
                  </div>
                  {viewerId === profile.id && (c.portfolio_project_id ? (
                    <span className={css.inPortfolio}>In your portfolio</span>
                  ) : (
                    <Button type="button" disabled={adding === c.project_id}
                      aria-label={`Add to portfolio: ${c.title}`}
                      onClick={async () => {
                        setAdding(c.project_id);
                        try {
                          const pf = await addCreditToPortfolio(profile.id, c);
                          setCredits((prev) => prev.map((x) => (x.project_id === c.project_id ? { ...x, portfolio_project_id: pf.id } : x)));
                          toast(`“${c.title}” is in your portfolio, private until you publish it. Add clips and stills there.`, 'success');
                        } catch (e) { toast(e instanceof Error ? e.message : 'Could not add it', 'error'); }
                        finally { setAdding(null); }
                      }}
                      variant="primary" size="sm">
                      {adding === c.project_id ? 'Adding…' : 'Add to portfolio'}
                    </Button>
                  ))}
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ── Portfolio Section ─────────────────────────────────────────────────── */}
        <section className={css.section} aria-labelledby="portfolio-title">
          <div className={css.sectionHead}>
            <h2 id="portfolio-title">Portfolio</h2>
            {projects.length > 0 && (
              <span className={css.meta}>
                {projects.length} {projects.length === 1 ? 'project' : 'projects'} · {totalClips} {totalClips === 1 ? 'clip' : 'clips'}
              </span>
            )}
          </div>

          {projects.length === 0 ? (
            <EmptyState icon={<Film size={28} />} title="No portfolio projects yet" />
          ) : (
            <div className={css.grid}>
              {projects.map(project => (
                <Link key={project.id} href={`/p/${project.share_token}`} className={css.piece}>
                  {thumbOf(project) && (
                    <div className={css.thumb}>
                      {/* eslint-disable-next-line @next/next/no-img-element -- thumbnails come from YouTube, Drive or the owner's links */}
                      <img src={thumbOf(project)!} alt="" loading="lazy" />
                      {project.portfolio_media.length > 1 && <span className={css.more}>+{project.portfolio_media.length - 1}</span>}
                    </div>
                  )}
                  {project.portfolio_media.length === 0 && !project.cover_url && (
                    <div className={css.thumb}><Film size={20} aria-hidden /></div>
                  )}
                  <div className={css.pieceTitle}>{project.title}</div>
                  <div className={css.meta}>
                    {project.portfolio_media.length} {project.portfolio_media.length === 1 ? 'clip' : 'clips'}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

      </div>
    </div>
  );
}
