'use client';

import { useState } from 'react';
import { Play, X, ExternalLink } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { DUR, EASE_EXPO } from '@/lib/ui/motion';
import GrainOverlay from '@/components/ui/GrainOverlay';
import SectionLabel from '@/components/ui/SectionLabel';
import AnimatedSection from '@/components/ui/AnimatedSection';
import { getPortfolioProjects, getPortfolioOwner } from '@/lib/supabase/portfolio';
import { headerOf, type OwnerProfile } from '@/lib/portfolio/header';
import { PortfolioLinks } from '@/components/portfolio/PortfolioLinks';
import { listReleases } from '@/lib/supabase/campaigns';
import { useEffect } from 'react';
import { ProtectedPage } from '@/lib/os';
import { usePillStage } from '@/lib/os/PillContext';
import { SkeletonList } from '@/components/ui/Skeleton';
import { awaitOSUser } from '@/lib/os';
import { videoEmbed } from '@/lib/studio/media-kind';
import { usePhoneLayout } from '@/lib/os/usePhone';
import { showcase } from '@/lib/portfolio/curation';
import { desktopRhythm, phoneRhythm, desktopPlacement, DESKTOP_COLUMNS } from '@/lib/portfolio/rhythm';
import AmbientLight from '@/components/ui/AmbientLight';
import { TypeCover } from '@/components/portfolio/TypeCover';
import { PillZone } from '@/components/island/PillZone';

interface Video {
  id: string;
  title: string;
  category: string;
  role: string;
  description: string;
  year: string;
  /** The piece's first media link (YouTube, Vimeo, Google Drive, an image, or any page). */
  url: string | null;
  thumb: string | null;
  embedSrc: string | null;
  sourceProjectId: string | null;
  /** The piece's own colour, for its designed cover. */
  accent: string | null;
}

const isImageUrl = (url: string | null) => !!url && /\.(png|jpe?g|gif|webp|avif)(\?|$)/i.test(url);

/** A piece's card. With a ratio it sizes itself; without one (a tall piece) it fills the grid cell it is placed in. */
function VideoCard({ video, onClick, aspectRatio = '16/9', large = false }: { video: Video; onClick: (v: Video) => void; aspectRatio?: string | null; large?: boolean }) {
  const [hover, setHover] = useState(false);

  return (
    <PillZone descriptor={{ module: 'portfolio', title: video.title, accent: video.accent ?? undefined, fields: [{ label: 'Role', value: video.role || video.category || 'Work' }, ...(video.year ? [{ label: 'Year', value: video.year }] : [])], actions: [
      { id: `open-work-${video.id}`, slot: 'open', label: video.embedSrc ? '→ Play' : '→ Open work', onClick: () => onClick(video) },
      ...(video.url ? [{ id: `share-work-${video.id}`, slot: 'share' as const, label: 'Open link', onClick: () => window.open(video.url!, '_blank', 'noopener,noreferrer') }] : []),
    ] }}>
    <motion.div
      whileHover={{ scale: 1.008 }}
      transition={{ duration: DUR.slower, ease: EASE_EXPO }}
      style={{
        position: 'relative',
        overflow: 'hidden',
        aspectRatio: aspectRatio ?? undefined,
        height: aspectRatio ? undefined : '100%',
        minHeight: aspectRatio ? undefined : 240,
        background: 'var(--media-bg)',
        border: '1px solid rgba(var(--ink-rgb), 0.04)',
        cursor: 'none',
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={() => onClick(video)}
    >
      {video.thumb ? (
        // eslint-disable-next-line @next/next/no-img-element -- thumbnails come from YouTube, Drive or the owner's own links
        <img
          src={video.thumb}
          alt={video.title}
          loading="lazy"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block', transition: 'transform 0.7s var(--ease-expo)', transform: hover ? 'scale(1.05)' : 'scale(1)' }}
        />
      ) : (
        <TypeCover title={video.title} accent={video.accent} />
      )}

      <div style={{
        position: 'absolute',
        inset: 0,
        background: hover
          ? 'linear-gradient(transparent 10%, rgba(var(--scrim-rgb), 0.85))'
          : 'linear-gradient(transparent 30%, rgba(var(--scrim-rgb), 0.92))',
        transition: 'background var(--dur-slower)',
      }} />

      <div style={{
        position: 'absolute',
        top: 14,
        right: 14,
        fontSize: 11,
        letterSpacing: 'var(--caps-track)',
        textTransform: 'var(--caps)',
        color: 'light-dark(color-mix(in srgb, var(--accent) 55%, white), var(--accent))',
        fontFamily: 'var(--mono)',
        padding: '4px 8px',
        background: 'rgba(var(--scrim-rgb), 0.6)',
        backdropFilter: 'var(--blur-sm)',
      }}>
        {video.category}
      </div>

      {video.embedSrc && (
      <motion.div
        animate={{ scale: hover ? 1.1 : 1, opacity: hover ? 1 : 0.6 }}
        transition={{ duration: DUR.slow }}
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: 48,
          height: 48,
          borderRadius: '50%',
          border: `1.5px solid ${hover ? 'var(--accent)' : 'rgba(255,255,255,0.4)'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: hover ? 'rgba(var(--accent-rgb), 0.12)' : 'rgba(var(--scrim-rgb), 0.3)',
          backdropFilter: 'var(--blur-sm)',
          transition: 'border-color var(--dur-slow), background var(--dur-slow)',
        }}
      >
        <Play size={16} fill={hover ? 'var(--accent)' : 'var(--media-fg)'} color={hover ? 'var(--accent)' : 'var(--media-fg)'} style={{ marginLeft: 2 }} />
      </motion.div>
      )}

      <motion.div
        animate={{ y: hover ? 0 : 4 }}
        transition={{ duration: DUR.slow, ease: EASE_EXPO }}
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          padding: 20,
          width: '100%',
        }}
      >
        {/* The card is a video frame, dark in every theme, so its words are light in every theme (not the theme's ink). */}
        {/* With a designed cover the title is already set large on the card: here it stays for screen readers only. */}
        <h2 className={video.thumb ? undefined : 'sr-only'} style={{
          fontFamily: 'var(--display)',
          fontSize: large ? 'clamp(1.25rem, 3vw, 2.4rem)' : 'clamp(1rem, 2vw, 1.5rem)',
          letterSpacing: '-0.02em',
          lineHeight: 1,
          marginBottom: 4,
          color: 'var(--media-fg)',
        }}>
          {video.title}
        </h2>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--media-fg-dim)', textTransform: 'var(--caps)' }}>
          {[video.role, video.year].filter(Boolean).join(' · ')}
        </div>
        {hover && (
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DUR.slow }}
            style={{
              fontFamily: 'var(--serif)',
              fontSize: 12,
              color: 'var(--media-fg-dim)',
              marginTop: 6,
              fontStyle: 'italic',
              maxWidth: 380,
            }}
          >
            {video.description}
          </motion.p>
        )}
      </motion.div>
    </motion.div>
    </PillZone>
  );
}

function ProjectBible({ project, onClose }: { project: Video | null; onClose: () => void }) {
  if (!project) return null;
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        style={{
          position: 'fixed', inset: 0, zIndex: 'var(--z-modal)',
          background: 'var(--surface)',
          backdropFilter: 'var(--blur-island)',
          overflowY: 'auto',
          padding: 'calc(var(--s-12) + var(--s-7) + var(--mc-safe-top)) max(var(--s-8), var(--mc-safe-right)) calc(var(--s-12) + var(--s-7) + var(--mc-safe-bottom)) max(var(--s-8), var(--mc-safe-left))',
        }}
        onClick={onClose}
      >
        <div style={{ maxWidth: 'var(--w-content)', margin: '0 auto' }} onClick={e => e.stopPropagation()}>
          <button onClick={onClose} style={{ position: 'fixed', top: 'calc(32px + var(--mc-safe-top))', right: 'max(32px, var(--mc-safe-right))', background: 'none', border: 'none', color: 'var(--fg-dim)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)' }}>
            <X size={16} /> Close Bible
          </button>

          <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: DUR.slower, ease: EASE_EXPO }}>
            <SectionLabel text={project.year ? `Project Bible — ${project.year}` : 'Project Bible'} />
            <h1 style={{ fontFamily: 'var(--display)', fontSize: 'clamp(3rem, 10vw, 7rem)', letterSpacing: '-0.02em', lineHeight: 1, marginBottom: 20 }}>{project.title}</h1>
            <div style={{ display: 'flex', gap: 24, marginBottom: 48 }}>
               <div>
                 <div style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--accent)', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', marginBottom: 4 }}>Role</div>
                 <div style={{ fontSize: 14, color: 'var(--fg-strong)' }}>{project.role}</div>
               </div>
               <div>
                 <div style={{ fontSize: 11, fontFamily: 'var(--mono)', color: 'var(--accent)', textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', marginBottom: 4 }}>Category</div>
                 <div style={{ fontSize: 14, color: 'var(--fg-strong)' }}>{project.category}</div>
               </div>
            </div>
          </motion.div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 24, marginBottom: 48 }}>
            <div style={{ aspectRatio: '16/9', background: 'var(--media-bg)', border: '1px solid var(--hairline)', borderRadius: 8, overflow: 'hidden' }}>
              {project.embedSrc ? (
                <iframe
                  src={project.embedSrc}
                  title={project.title}
                  width="100%" height="100%"
                  allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen
                  style={{ border: 'none', display: 'block' }}
                />
              ) : isImageUrl(project.url) ? (
                // eslint-disable-next-line @next/next/no-img-element -- the owner's own image link
                <img src={project.url!} alt={project.title} style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
              ) : project.url ? (
                <a href={project.url} target="_blank" rel="noopener noreferrer" style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, color: 'var(--fg)', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textDecoration: 'none' }}>
                  <ExternalLink size={14} /> OPEN MEDIA
                </a>
              ) : (
                <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--fg-dim)', fontFamily: 'var(--mono)', fontSize: 11 }}>No media added yet</div>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              {project.description && (
                <div style={{ padding: 24, background: 'rgba(var(--ink-rgb), 0.02)', border: '1px solid rgba(var(--ink-rgb), 0.05)', borderRadius: 8 }}>
                  <h2 style={{ fontSize: 12, fontWeight: 700, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)', marginBottom: 12 }}>Summary</h2>
                  <p style={{ fontFamily: 'var(--serif)', fontSize: 14, lineHeight: 1.6, color: 'var(--fg-muted)', fontStyle: 'italic' }}>{project.description}</p>
                </div>
              )}
              {project.sourceProjectId && (
                <Link href={`/projects/${project.sourceProjectId}`} style={{ padding: 20, background: 'var(--accent)', color: 'var(--on-accent)', borderRadius: 8, textDecoration: 'none', textAlign: 'center', fontWeight: 700, fontSize: 12, textTransform: 'var(--caps)', letterSpacing: 'var(--caps-track)' }}>
                  Open the project
                </Link>
              )}
            </div>
          </div>


        </div>
      </motion.div>
    </AnimatePresence>
  );
}

const FEST_COLOR: Record<string, string> = {
  planned: 'var(--fg-dim)',
  submitted: 'var(--warn)',
  accepted: 'var(--ok)',
  rejected: 'var(--danger)',
};

interface FestivalEntry { id: string; name: string; status: string; deadline?: string; projectTitle: string; }
interface CampaignEntry { id: string; title: string; platform?: string; budget?: number | null; projectTitle: string; }

export default function PortfolioPage() {
  const [activeVideo, setActiveVideo] = useState<Video | null>(null);
  const [videosList, setVideosList] = useState<Video[]>([]);
  const [owner, setOwner] = useState<OwnerProfile | null>(null);
  const [repeats, setRepeats] = useState(0);
  const [uid, setUid] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [releasesLoading, setReleasesLoading] = useState(true);
  const [releasesFailed, setReleasesFailed] = useState(false);
  const [ownerFailed, setOwnerFailed] = useState(false);

  const searchParams = useSearchParams();
  const [view, setView] = useState<'showcase' | 'distribution'>(searchParams.get('tab') === 'distribution' ? 'distribution' : 'showcase');
  const [festivals, setFestivals] = useState<FestivalEntry[]>([]);
  const phone = usePhoneLayout().phone;
  const [campaigns, setCampaigns] = useState<CampaignEntry[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const user = await awaitOSUser();
        if (!user) return;
        const releases = await listReleases();
        const projRes = { data: releases.projects }, campRes = { data: releases.campaigns };
        const titleById = new Map((projRes.data || []).map((p: any) => [p.id, p.title]));
        const fests: FestivalEntry[] = [];
        (projRes.data || []).forEach((p: any) => {
          (p.festival_submissions || []).forEach((f: any) => {
            fests.push({ id: f.id || `${p.id}-${f.name}`, name: f.name, status: f.status || 'planned', deadline: f.deadline, projectTitle: p.title });
          });
        });
        setFestivals(fests);
        setCampaigns((campRes.data || []).map((c: any) => ({ id: c.id, title: c.title, platform: c.platform, budget: c.budget, projectTitle: titleById.get(c.project_id) || 'Untitled' })));
      } catch (err) {
        console.error('Could not load festivals and campaigns:', err);
        setReleasesFailed(true);
      } finally {
        setReleasesLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const user = await awaitOSUser();
        if (!user) { setLoading(false); return; }
        setUid(user.id);

        // Both settle before either is used, so a failed pieces read never costs the name and bio that did load.
        const [piecesRead, profile] = await Promise.allSettled([getPortfolioProjects(user.id), getPortfolioOwner(user.id)]);
        if (profile.status === 'fulfilled') setOwner(profile.value);
        else setOwnerFailed(true);
        if (piecesRead.status === 'rejected') throw piecesRead.reason;
        const data = piecesRead.value;
        // The order the person chose in Manage (pins first, then their order): the first piece leads the page.
        // A project that reached the portfolio twice (a pitch board and a credit, say) shows once.
        const shown = showcase(data || []);
        setRepeats(shown.repeats);
        const fetchedVideos: Video[] = shown.pieces.map((p: any) => {
          const media = p.portfolio_media?.[0];
          const url: string | null = media?.url || null;
          const embed = videoEmbed(url);
          return {
            id: p.id,
            title: p.title,
            category: p.category || '',
            role: p.role || '',
            description: p.description || '',
            year: p.year?.toString() || '',
            url,
            thumb: p.cover_url || media?.thumbnail_url || embed?.thumbnail || (isImageUrl(url) ? url : null),
            embedSrc: embed?.src ?? null,
            sourceProjectId: p.source_project_id ?? null,
            accent: p.accent_color ?? null,
          };
        });
        setVideosList(fetchedVideos);
      } catch (err) {
        console.error('Could not load the portfolio:', err);
        setLoadError('Could not load your portfolio. Reload to try again.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // The first piece leads in the hero; the grid holds the rest, in its rhythm.
  const featured = videosList[0] ?? null;
  const rest = videosList.slice(1);
  const desktopSpans = desktopRhythm(rest.length, { lead: false });
  const phoneSpans = phoneRhythm(rest.length, { lead: false });
  const header = headerOf(owner);

  usePillStage(
    {
      module: 'portfolio',
      title: header.name,
      accent: 'var(--warn)',
      // A failed read is not a count of zero.
      fields: loadError ? [] : [
        { label: 'Works', value: `${videosList.length}`, color: 'var(--warn)' },
      ],
    }
  );

  return (
    <ProtectedPage require="signed-in">
      {/* No background here: the root carries the dark (or the paper), and the light runs past every edge (D3). */}
      <div style={{ color: 'var(--fg)', minHeight: '100dvh' }}>
      <AmbientLight />
      <GrainOverlay />

      <div style={{ position: 'relative', zIndex: 1 }}>
      {/* The first screen is the person and their strongest piece (3.58 D1): the name, what they do, and the piece they
          put first in Manage, big enough to play from here. No tall empty band above it. */}
      <header data-portfolio-hero style={{
        maxWidth: 'var(--w-content)', margin: '0 auto', padding: phone ? '28px 20px 36px' : '56px 20px 56px',
        display: 'grid', gap: phone ? 28 : 48, alignItems: 'end',
        gridTemplateColumns: phone || (!featured && !loading) ? 'minmax(0, 1fr)' : 'minmax(0, 5fr) minmax(0, 7fr)',
      }}>
           <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: DUR.slower, delay: 0.1 }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 20 }}>
               {header.avatarUrl && (
                 // eslint-disable-next-line @next/next/no-img-element -- the person's own avatar, from their profile
                 <img src={header.avatarUrl} alt="" width={72} height={72} style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover' }} />
               )}
               <SectionLabel text={header.openToWork ? 'Open to work' : 'Portfolio'} />
             </div>
             <h1 style={{ fontFamily: 'var(--display)', fontSize: phone ? 'clamp(2.6rem, 13vw, 4.2rem)' : 'clamp(2.8rem, 4.6vw, 5.2rem)', letterSpacing: '-0.02em', lineHeight: 1, marginBottom: 16, textTransform: 'uppercase', overflowWrap: 'anywhere' }}>{header.name}</h1>
             {header.line && <p style={{ fontFamily: 'var(--mono)', fontSize: 12, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--accent)', marginBottom: 12 }}>{header.line}</p>}
             {header.bio && <p style={{ fontFamily: 'var(--serif)', fontSize: 16, color: 'var(--fg-muted)', maxWidth: 'var(--w-form)', lineHeight: 1.6 }}>{header.bio}</p>}
             {uid && <PortfolioLinks userId={uid} />}
             {ownerFailed && <p role="alert" style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--danger)', marginTop: 12 }}>Could not load your name and bio. Reload to try again.</p>}
             {header.sparse && !loading && !ownerFailed && (
               <p style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--fg-dim)', marginTop: 12 }}>
                 Say what you do and where, in your <Link href="/profile" style={{ color: 'var(--accent)' }}>profile</Link>, and it shows here.
               </p>
             )}
           </motion.div>
           {featured ? (
             <motion.div initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.9, delay: 0.2, ease: EASE_EXPO }}>
               <div style={{ fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--fg-dim)', marginBottom: 10 }}>
                 Featured
               </div>
               <VideoCard video={featured} onClick={setActiveVideo} aspectRatio="16/9" large />
             </motion.div>
           ) : loading && !phone ? (
             <div aria-hidden style={{ aspectRatio: '16/9', background: 'var(--media-bg)', opacity: 0.5 }} />
           ) : null}
      </header>
      <div style={{ borderBottom: '1px solid rgba(var(--ink-rgb), 0.05)' }} />

      <div style={{ maxWidth: 'var(--w-content)', margin: '0 auto', padding: '0 20px', display: 'flex', gap: 4, borderBottom: '1px solid var(--hairline)' }}>
        {([['showcase', 'Showcase'], ['distribution', 'Distribution']] as const).map(([key, label]) => {
          const active = view === key;
          return (
            <button key={key} onClick={() => setView(key)} style={{
              padding: '16px 20px', background: 'transparent', border: 'none', cursor: 'pointer',
              borderBottom: active ? '2px solid var(--warn)' : '2px solid transparent', marginBottom: -2,
              color: active ? 'var(--fg)' : 'var(--fg-dim)', fontFamily: 'var(--mono)',
              fontSize: 12, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', transition: 'color var(--dur)',
            }}
            onMouseEnter={e => { if (!active) e.currentTarget.style.color = 'var(--fg-muted)'; }}
            onMouseLeave={e => { if (!active) e.currentTarget.style.color = 'var(--fg-dim)'; }}
            >{label}</button>
          );
        })}
      </div>

      {view === 'distribution' && (
        <section style={{ maxWidth: 'var(--w-content)', margin: '0 auto', padding: '48px 20px 48px' }}>
          <AnimatedSection>
            <SectionLabel text="Festival Circuit" />
            <p style={{ fontFamily: 'var(--serif)', fontSize: 15, color: 'var(--fg-muted)', maxWidth: 560, lineHeight: 1.6, marginBottom: 24 }}>
              Where the finished work is going — festival submissions and promotional campaigns across every production.
            </p>
          </AnimatedSection>
          {releasesLoading ? (
            <SkeletonList label="Loading festivals and campaigns" rows={2} height={96} gap={12} />
          ) : releasesFailed ? (
            <p role="alert" style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--danger)' }}>Could not load your festivals and campaigns. Reload to try again.</p>
          ) : (<>
          {festivals.length === 0 ? (
            <div style={{ padding: '48px 0', fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)' }}>No festival submissions tracked yet — add them from a project&rsquo;s Distribution panel.</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12, marginBottom: 48 }}>
              {festivals.map(f => {
                const col = FEST_COLOR[f.status] || 'var(--fg-dim)';
                return (
                  <div key={f.id} style={{ background: 'rgba(var(--ink-rgb), 0.02)', border: '1px solid var(--hairline)', borderLeft: `3px solid ${col}`, borderRadius: 8, padding: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 8 }}>
                      <span style={{ fontFamily: 'var(--display)', fontSize: '1.15rem', letterSpacing: '-0.02em' }}>{f.name}</span>
                      <span style={{ flexShrink: 0, fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: col, background: `color-mix(in srgb, ${col} 12%, transparent)`, border: `1px solid color-mix(in srgb, ${col} 27%, transparent)`, borderRadius: 9999, padding: '2px 8px' }}>{f.status}</span>
                    </div>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>{f.projectTitle}{f.deadline ? ` · ${f.deadline}` : ''}</div>
                  </div>
                );
              })}
            </div>
          )}

          <AnimatedSection>
            <SectionLabel text="Campaigns" />
          </AnimatedSection>
          {campaigns.length === 0 ? (
            <div style={{ padding: '32px 0', fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--fg-dim)', letterSpacing: 'var(--caps-track)' }}>No campaigns planned yet — build them in Studio&rsquo;s Promos tab.</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
              {campaigns.map(c => (
                <div key={c.id} style={{ background: 'rgba(var(--ink-rgb), 0.02)', border: '1px solid var(--hairline)', borderRadius: 8, padding: 16 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 8 }}>
                    <span style={{ fontFamily: 'var(--display)', fontSize: '1.15rem', letterSpacing: '-0.02em' }}>{c.title}</span>
                    {c.platform && <span style={{ flexShrink: 0, fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--jobs-text)', background: 'rgba(var(--violet-rgb), 0.14)', border: '1px solid rgba(var(--violet-rgb), 0.3)', borderRadius: 9999, padding: '2px 8px' }}>{c.platform}</span>}
                  </div>
                  <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>{c.projectTitle}{c.budget ? ` · $${Number(c.budget).toLocaleString()}` : ''}</div>
                </div>
              ))}
            </div>
          )}
          </>)}
        </section>
      )}

      {view === 'showcase' && (<>
      <section style={{ maxWidth: 'var(--w-content)', margin: '0 auto', padding: '48px 20px 48px' }}>
        <AnimatedSection>
          <SectionLabel text={loadError ? 'The Work' : `The Work — ${videosList.length} ${videosList.length === 1 ? 'Project' : 'Projects'}`} />
        </AnimatedSection>

        {loading && videosList.length === 0 ? (
          <SkeletonList label="Loading published work" rows={3} height={120} gap={16} />
        ) : videosList.length === 0 ? (
          <div style={{ padding: '48px 0', textAlign: 'center', border: '1px dashed var(--line)', borderRadius: 14 }}>
            <div style={{ fontFamily: 'var(--mono)', fontSize: 12, letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)', marginBottom: 10 }}>
              {loadError ? `⚠ ${loadError}` : 'NO PUBLISHED WORK YET'}
            </div>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 14, color: 'var(--fg-dim)'}}>
              Published portfolio projects will appear here.
            </div>
          </div>
        ) : (
          <>
            {/* The editorial rhythm (lib/portfolio/rhythm.ts, lead: false since the hero carries the first piece): tall,
                paired, three-up and wide pieces in turn on a desk; two-up on a phone. */}
            {rest.length === 0 && (
              <p style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--fg-dim)' }}>
                Your other pieces show here as you <Link href="/portfolio/manage" style={{ color: 'var(--accent)', textDecoration: 'underline', textUnderlineOffset: 2 }}>add them</Link>.
              </p>
            )}
            <div data-portfolio-grid style={{ display: 'grid', gridTemplateColumns: phone ? 'repeat(2, 1fr)' : `repeat(${DESKTOP_COLUMNS}, 1fr)`, gridAutoFlow: 'row dense', gap: 4 }}>
              {rest.map((v, i) => {
                if (phone) {
                  const full = phoneSpans[i] === 'full';
                  return (
                    <AnimatedSection key={v.id} delay={Math.min(i, 6) * 0.06} style={{ gridColumn: full ? '1 / -1' : undefined }}>
                      <VideoCard video={v} onClick={setActiveVideo} large={full} />
                    </AnimatedSection>
                  );
                }
                const span = desktopSpans[i];
                const { aspectRatio, ...placement } = desktopPlacement(span);
                return (
                  <AnimatedSection key={v.id} delay={Math.min(i, 6) * 0.06} style={{ ...placement, minWidth: 0 }}>
                    <div data-span={span} style={{ height: aspectRatio ? undefined : '100%' }}>
                      <VideoCard video={v} onClick={setActiveVideo} aspectRatio={aspectRatio ?? null} large={span === 'wide' || span === 'half' || span.startsWith('tall')} />
                    </div>
                  </AnimatedSection>
                );
              })}
            </div>
            {repeats > 0 && (
              <p data-portfolio-repeats style={{ fontFamily: 'var(--mono)', fontSize: 12, color: 'var(--fg-dim)', marginTop: 16 }}>
                {repeats === 1 ? 'One piece is in your portfolio twice and shows once.' : `${repeats} pieces are in your portfolio twice and show once.`}{' '}
                <Link href="/portfolio/manage" style={{ color: 'var(--accent)' }}>Remove the extra copy in Manage</Link>.
              </p>
            )}
          </>
        )}
      </section>

      </>)}
      </div>

      <ProjectBible project={activeVideo} onClose={() => setActiveVideo(null)} />
      </div>
    </ProtectedPage>
  );
}
