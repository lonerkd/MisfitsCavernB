'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useDialogFocus } from '@/lib/ui/useDialogFocus';
import Link from 'next/link';
import { Film } from 'lucide-react';
import { getPublicPortfolio } from '@/lib/supabase/portfolio';
import { ReportButton } from '@/components/ui/ReportButton';
import { signedInUserId } from '@/lib/supabase/reports';
import EmptyState from '@/components/ui/EmptyState';
import type { PublicProfile } from '@/lib/supabase/profiles';
import type { PortfolioBlock } from '@/lib/supabase/portfolio';
import Avatar from '@/components/ui/Avatar';
import { videoEmbed } from '@/lib/studio/media-kind';
import { PanelLoading } from '@/components/ui/Loading';
import { LoadFailed } from '@/components/portfolio/LoadFailed';

interface MediaItem {
  id: string;
  title: string;
  media_type: string;
  url: string;
  thumbnail_url?: string;
}

/** What a media row is on screen: only a link the player understands is a video. */
const isImage = (m: MediaItem) => !videoEmbed(m.url) && (m.media_type === 'image' || /\.(png|jpe?g|gif|webp|avif)(\?|$)/i.test(m.url));

interface Project {
  id: string;
  user_id?: string;
  title: string;
  year: number | null;
  role: string | null;
  description: string | null;
  cover_url?: string | null;
  share_token: string;
  created_at: string;
  portfolio_media: MediaItem[];
  portfolio_blocks: PortfolioBlock[];
  profiles: PublicProfile | null;
}

/** The published portfolio's page (its server page, page.tsx, adds the link preview). */
export function PortfolioView({ token }: { token: string }) {
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Public pages load no session provider, so ask the auth client who is looking.
  const [viewerId, setViewerId] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void signedInUserId().then((id) => { if (live) setViewerId(id); });
    return () => { live = false; };
  }, []);
  const [playingMedia, setPlayingMedia] = useState<MediaItem | null>(null);

  useEffect(() => {
    const fetchProject = async () => {
      setLoading(true);
      try {
        const data = await getPublicPortfolio(token);
        if (!data) {
          setNotFound(true);
        } else {
          setProject(data as Project);
        }
      } catch (err) {

        console.error('Failed to load portfolio:', err);
        setFailed(true);
      } finally {
        setLoading(false);
      }
    };

    fetchProject();
  }, [token, attempt]);

  const closeModal = useCallback(() => setPlayingMedia(null), []);

  // The lightbox: focus moves in, Tab stays in, Escape closes, focus goes back to the thumbnail (lib/ui/useDialogFocus.ts).
  const lightbox = useRef<HTMLDivElement>(null);
  useDialogFocus(lightbox, !!playingMedia, closeModal);

  // ── Loading ──────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div data-theme="default" style={{ minHeight: '100dvh', background: 'var(--bg)' }}>
        <PanelLoading label="Loading this portfolio" minHeight={360} />
      </div>
    );
  }

  if (failed) {
    return (
      <main data-theme="default" style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)', display: 'grid', placeContent: 'center', padding: 24 }}>
        <LoadFailed what="this portfolio" onRetry={() => { setFailed(false); setAttempt((n) => n + 1); }} />
      </main>
    );
  }

  // ── Not Found ─────────────────────────────────────────────────────────────────
  if (notFound || !project) {
    return (
      <div data-theme="default" style={{
        minHeight: '100dvh',
        background: 'var(--bg)',
        color: 'var(--fg)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
        fontFamily: 'var(--mono)',
      }}>
        <div style={{
          fontFamily: 'var(--display)',
          fontSize: 'clamp(3rem, 10vw, 7rem)',
          letterSpacing: '-0.02em',
          color: 'var(--accent)',
          lineHeight: 1,
        }}>
          404
        </div>
        <p style={{ fontSize: 13, letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)' }}>
          PORTFOLIO NOT FOUND
        </p>
        <p style={{ fontSize: 11, maxWidth: 320, textAlign: 'center', lineHeight: 1.7, color: 'var(--fg-dim)' }}>
          This link is wrong, or its owner has made the piece private or removed it.
        </p>
        <Link
          href="/portfolios"
          style={{
            marginTop: 8,
            padding: '10px 24px',
            border: '1px solid rgba(var(--ink-rgb), 0.15)',
            color: 'var(--fg)',
            fontFamily: 'var(--mono)',
            fontSize: 11,
            letterSpacing: 'var(--caps-track)',
            textDecoration: 'none',
            transition: 'border-color var(--dur), color var(--dur)',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLAnchorElement).style.borderColor = 'var(--accent)';
            (e.currentTarget as HTMLAnchorElement).style.color = 'var(--accent)';
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLAnchorElement).style.borderColor = 'rgba(var(--ink-rgb), 0.15)';
            (e.currentTarget as HTMLAnchorElement).style.color = 'var(--fg)';
          }}
        >
          BROWSE PORTFOLIOS
        </Link>

        <div style={{ position: 'fixed', bottom: 'calc(28px + var(--mc-safe-bottom))', left: 0, right: 0, textAlign: 'center' }}>
          <FooterLink />
        </div>
      </div>
    );
  }

  const { title, year, role, description, portfolio_media, profiles } = project;
  const avatarInitial = profiles?.username?.[0]?.toUpperCase() ?? '?';

  const blocks = (project.portfolio_blocks || []).filter(b => b.block_type !== 'cover');
  const coverBlock = (project.portfolio_blocks || []).find(b => b.block_type === 'cover');
  const effectiveDescription = description || coverBlock?.body || null;

  // ── Main Page ─────────────────────────────────────────────────────────────────
  return (
    <div data-theme="default" style={{ minHeight: '100dvh', background: 'var(--bg)', color: 'var(--fg)' }}>

      <header style={{
        position: 'relative',
        width: '100%',
        minHeight: 'clamp(260px, 38vw, 480px)',
        background: 'linear-gradient(160deg, #111 0%, #080808 60%, rgba(var(--accent-rgb), 0.06) 100%)',
        borderBottom: '1px solid rgba(var(--ink-rgb), 0.05)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        padding: 'clamp(32px, 5vw, 48px)',
        overflow: 'hidden',
      }}>
        {project.cover_url && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- the person's own cover link, not a next/image host */}
            <img src={project.cover_url} alt="" referrerPolicy="no-referrer" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
            {/* Fade to the page so the title stays readable over any picture, in any theme. */}
            <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, var(--bg) 0%, color-mix(in srgb, var(--bg) 30%, transparent) 70%)' }} />
          </>
        )}
        <div style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'linear-gradient(rgba(var(--ink-rgb), 0.015) 1px, transparent 1px), linear-gradient(90deg, rgba(var(--ink-rgb), 0.015) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          pointerEvents: 'none',
        }} />

        <div style={{
          position: 'absolute',
          bottom: 0,
          left: 'clamp(32px, 5vw, 64px)',
          width: 64,
          height: 2,
          background: 'var(--accent)',
        }} />

        <h1 style={{
          fontFamily: 'var(--display)',
          fontSize: 'clamp(2.8rem, 8vw, 6.5rem)',
          letterSpacing: '-0.02em',
          lineHeight: 0.95,
          margin: 0,
          marginBottom: 20,
          position: 'relative',
          zIndex: 1,
          wordBreak: 'break-word',
        }}>
          {title}
        </h1>

        {profiles && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            position: 'relative',
            zIndex: 1,
          }}>
            <div style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              background: profiles.avatar_url ? 'transparent' : 'rgba(var(--accent-rgb), 0.25)',
              border: '1px solid rgba(var(--accent-rgb), 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              flexShrink: 0,
            }}>
              {profiles.avatar_url ? (
                <Avatar src={profiles.avatar_url} name={profiles.username} size={34} />
              ) : (
                <span style={{
                  fontFamily: 'var(--display)',
                  fontSize: '1rem',
                  color: 'var(--accent)',
                  letterSpacing: 0,
                }}>
                  {avatarInitial}
                </span>
              )}
            </div>

            <div>
              <div style={{
                fontFamily: 'var(--mono)',
                fontSize: 12,
                letterSpacing: 'var(--caps-track)',
                opacity: 0.85,
              }}>
                {profiles.username}
              </div>
              {profiles.role && (
                <div style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 11,
                  letterSpacing: 'var(--caps-track)',
                  marginTop: 2, color: 'var(--fg-dim)' }}>
                  {profiles.role.toUpperCase()}
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <section style={{
        maxWidth: 900,
        margin: '0 auto',
        padding: 'clamp(32px, 5vw, 48px) clamp(20px, 5vw, 48px)',
      }}>
        {(year || role) && (
          <div style={{
            display: 'flex',
            gap: 32,
            marginBottom: description ? 32 : 0,
            flexWrap: 'wrap',
          }}>
            {year && (
              <div>
                <div style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 11,
                  letterSpacing: 'var(--caps-track)',
                  marginBottom: 6, color: 'var(--fg-dim)' }}>
                  YEAR
                </div>
                <div style={{
                  fontFamily: 'var(--display)',
                  fontSize: 'var(--display-4)', fontWeight: 800,
                  letterSpacing: '-0.02em',
                  color: 'var(--fg)',
                }}>
                  {year}
                </div>
              </div>
            )}
            {role && (
              <div>
                <div style={{
                  fontFamily: 'var(--mono)',
                  fontSize: 11,
                  letterSpacing: 'var(--caps-track)',
                  marginBottom: 6, color: 'var(--fg-dim)' }}>
                  ROLE
                </div>
                <div style={{
                  fontFamily: 'var(--serif)',
                  fontSize: '1.15rem',
                  fontStyle: 'italic',
                  color: 'var(--fg)',
                  opacity: 0.9,
                }}>
                  {role}
                </div>
              </div>
            )}
          </div>
        )}

        {effectiveDescription && (
          <p style={{
            fontFamily: 'var(--serif)',
            fontSize: 'clamp(1rem, 2vw, 1.2rem)',
            lineHeight: 1.8,
            color: 'var(--fg-dim)',
            maxWidth: 'var(--w-reading)',
            marginTop: (year || role) ? 0 : 0,
          }}>
            {effectiveDescription}
          </p>
        )}
      </section>

      {blocks.length > 0 && (
        <section style={{
          maxWidth: 900,
          margin: '0 auto',
          padding: '0 clamp(20px, 5vw, 48px) clamp(40px, 6vw, 48px)',
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {blocks.map(b => <DeckBlock key={b.id} block={b} />)}
          </div>
        </section>
      )}

      {blocks.length === 0 && portfolio_media.length > 0 && (
        <section style={{
          maxWidth: 'var(--w-content)',
          margin: '0 auto',
          padding: '0 clamp(20px, 5vw, 48px) clamp(48px, 8vw, 48px)',
        }}>
          <div style={{
            fontFamily: 'var(--mono)',
            fontSize: 11,
            letterSpacing: 'var(--caps-track)',
            marginBottom: 20, color: 'var(--fg-dim)' }}>
            {`${portfolio_media.length} ${portfolio_media.every((m) => videoEmbed(m.url)) ? 'CLIP' : 'PIECE'}${portfolio_media.length === 1 ? '' : 'S'}`}
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 300px), 1fr))',
            gap: 16,
          }}>
            {portfolio_media.map((media) => (
              <VideoCard
                key={media.id}
                media={media}
                onClick={() => setPlayingMedia(media)}
              />
            ))}
          </div>
        </section>
      )}

      {blocks.length === 0 && portfolio_media.length === 0 && (
        <div style={{
          maxWidth: 900,
          margin: '0 auto',
          padding: '0 clamp(20px, 5vw, 48px) 48px',
        }}>
          <div style={{ borderTop: '1px solid rgba(var(--ink-rgb), 0.05)', paddingTop: 32 }}>
            <EmptyState icon={<Film size={28} />} title="No media yet" />
          </div>
        </div>
      )}

      <footer style={{
        borderTop: '1px solid rgba(var(--ink-rgb), 0.04)',
        padding: '24px 24px',
        textAlign: 'center',
      }}>
        {viewerId && project.user_id !== viewerId && (
          <div style={{ marginBottom: 12 }}><ReportButton kind="portfolio" targetId={project.id} /></div>
        )}
        <FooterLink />
      </footer>

      {playingMedia && (
        <div
          ref={lightbox}
          tabIndex={-1}
          role="dialog"
          aria-label={playingMedia.title || 'Media'}
          aria-modal="true"
          style={{
            outline: 'none',
            position: 'fixed',
            inset: 0,
            background: 'rgba(var(--scrim-rgb), 0.96)',
            backdropFilter: 'var(--blur-lg)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 'var(--z-modal)',
          }}
          onClick={closeModal}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 1040,
              margin: '0 20px',
              position: 'relative',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={closeModal}
              aria-label="Close"
              style={{
                position: 'fixed',
                top: 'calc(20px + var(--mc-safe-top))',
                right: 'max(24px, var(--mc-safe-right))',
                background: 'var(--fill)',
                border: '1px solid var(--line)',
                color: 'var(--fg)',
                cursor: 'pointer',
                width: 40,
                height: 40,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 4,
                transition: 'background var(--dur)',
                zIndex: 9001,
              }}
              onMouseEnter={e => (e.currentTarget.style.background = 'rgba(var(--accent-rgb), 0.18)')}
              onMouseLeave={e => (e.currentTarget.style.background = 'rgba(var(--ink-rgb), 0.06)')}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <line x1="1" y1="1" x2="13" y2="13" />
                <line x1="13" y1="1" x2="1" y2="13" />
              </svg>
            </button>

            <div style={{ aspectRatio: '16/9', background: '#000', width: '100%' }}>
              {videoEmbed(playingMedia.url) ? (
                <iframe
                  src={`${videoEmbed(playingMedia.url)!.src}?autoplay=1`}
                  width="100%"
                  height="100%"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                  allowFullScreen
                  style={{ border: 'none', display: 'block' }}
                  title={playingMedia.title}
                />
              ) : isImage(playingMedia) ? (
                // eslint-disable-next-line @next/next/no-img-element -- images from any host
                <img src={playingMedia.url} alt={playingMedia.title || ''} referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
              ) : (
                <a href={playingMedia.url} target="_blank" rel="noopener noreferrer" style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--media-fg)', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)' }}>
                  OPEN MEDIA ↗
                </a>
              )}
            </div>

            {playingMedia.title && playingMedia.title !== 'YouTube Video' && (
              <div style={{ marginTop: 16, paddingLeft: 2 }}>
                <h3 style={{
                  fontFamily: 'var(--display)',
                  fontSize: '1.3rem',
                  letterSpacing: '-0.02em',
                  margin: 0,
                  opacity: 0.85,
                }}>
                  {playingMedia.title}
                </h3>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function DeckBlock({ block }: { block: PortfolioBlock }) {
  const label: React.CSSProperties = {
    fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--fg-dim)', marginBottom: 8, textTransform: 'var(--caps)',
  };
  const wrap: React.CSSProperties = {
    padding: 'clamp(16px, 3vw, 24px)', borderRadius: 14,
    background: 'rgba(var(--ink-rgb), 0.02)', border: '1px solid var(--hairline)',
  };
  const heading: React.CSSProperties = { fontFamily: 'var(--display)', fontSize: '1.1rem', letterSpacing: '-0.02em', margin: 0 };
  const body: React.CSSProperties = { fontFamily: 'var(--serif)', fontSize: 13, lineHeight: 1.7, color: 'var(--fg-muted)', marginTop: 8 };

  switch (block.block_type) {
    case 'concept':
      return (
        <div style={wrap}>
          <div style={label}>Concept</div>
          {block.image_url && (
            // eslint-disable-next-line @next/next/no-img-element -- images from any host and /m/ permalinks
            <img src={block.image_url} alt={block.title || ''} width={800} height={420} loading="lazy" referrerPolicy="no-referrer" style={{ width: '100%', maxHeight: 420, objectFit: 'cover', borderRadius: 8, display: 'block' }} />
          )}
          {block.title && <h3 style={{ ...heading, marginTop: 10 }}>{block.title}</h3>}
        </div>
      );

    case 'scene': {
      const loc = [block.meta?.location, block.meta?.time_of_day].filter(Boolean).join(' · ');
      return (
        <div style={wrap}>
          <div style={label}>Scene</div>
          <h3 style={heading}>{block.title}</h3>
          {loc && <div style={{ fontFamily: 'var(--mono)', fontSize: 11, marginTop: 4, color: 'var(--fg-dim)' }}>{loc}</div>}
        </div>
      );
    }

    case 'budget': {
      const total = block.meta?.total ?? 0;
      const lines: { category: string; amount: number }[] = block.meta?.lines || [];
      return (
        <div style={wrap}>
          <div style={label}>Budget</div>
          <div style={{ fontFamily: 'var(--display)', fontSize: 'var(--display-4)', fontWeight: 800, letterSpacing: '-0.02em' }}>${Number(total).toLocaleString()}</div>
          {lines.length > 0 && (
            <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 4 }}>
              {lines.map((l, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-dim)' }}>
                  <span>{l.category}</span>
                  <span>${Number(l.amount).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    case 'crew':
      return (
        <div style={{ ...wrap, display: 'flex', alignItems: 'center', gap: 12 }}>
          {block.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- avatars from any host
            <img src={block.image_url} alt={block.title || ''} width={48} height={48} loading="lazy" referrerPolicy="no-referrer" style={{ borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
          ) : (
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(var(--accent-rgb), 0.15)', flexShrink: 0 }} />
          )}
          <div>
            <div style={label}>Crew</div>
            <h3 style={{ ...heading, marginTop: -6 }}>{block.title}</h3>
            {block.body && <div style={{ fontFamily: 'var(--mono)', fontSize: 11, marginTop: 2, color: 'var(--fg-dim)' }}>{block.body}</div>}
          </div>
        </div>
      );

    case 'script':
      return (
        <div style={wrap}>
          <div style={label}>Script Excerpt</div>
          <h3 style={heading}>{block.title}</h3>
          {block.body && <pre style={{ ...body, whiteSpace: 'pre-wrap', fontFamily: 'var(--mono)', fontSize: 12 }}>{block.body}</pre>}
        </div>
      );

    case 'media': {
      const url = block.meta?.url;
      const embed = videoEmbed(url);
      if (embed) {
        return (
          <div style={wrap}>
            <div style={label}>Media</div>
            <div style={{ aspectRatio: '16/9', background: '#000', borderRadius: 8, overflow: 'hidden' }}>
              <iframe
                src={embed.src}
                width="100%" height="100%" style={{ border: 'none', display: 'block' }}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen title={block.title || 'Video'}
              />
            </div>
          </div>
        );
      }
      return (
        <div style={wrap}>
          <div style={label}>Media</div>
          {/* eslint-disable-next-line @next/next/no-img-element -- user-supplied image URLs from any host */}
          {url && <img src={url} alt={block.title || ''} width={800} height={420} loading="lazy" referrerPolicy="no-referrer" style={{ width: '100%', maxHeight: 420, objectFit: 'cover', borderRadius: 8, display: 'block' }} />}
        </div>
      );
    }

    case 'text':
    default:
      if (!block.title && !block.body) return null;
      return (
        <div style={wrap}>
          {block.title && <h3 style={heading}>{block.title}</h3>}
          {block.body && <p style={body}>{block.body}</p>}
        </div>
      );
  }
}

function VideoCard({ media, onClick }: { media: MediaItem; onClick: () => void }) {
  const [hovered, setHovered] = useState(false);

  const thumb = media.thumbnail_url
    ?? videoEmbed(media.url)?.thumbnail
    ?? (isImage(media) ? media.url : null);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`${videoEmbed(media.url) ? 'Play' : 'View'} ${media.title || 'media'}`}
      onClick={onClick}
      onKeyDown={(e) => e.key === 'Enter' && onClick()}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        aspectRatio: '16/9',
        background: '#111',
        border: `1px solid ${hovered ? 'var(--accent)' : 'rgba(var(--ink-rgb), 0.07)'}`,
        boxShadow: hovered ? '0 12px 28px rgba(var(--scrim-rgb), 0.5), 0 0 16px rgba(var(--accent-rgb), 0.25)' : 'none',
        cursor: 'pointer',
        overflow: 'hidden',
        position: 'relative',
        transition: 'border-color var(--dur), transform var(--dur), box-shadow var(--dur)',
        transform: hovered ? 'translateY(-2px)' : 'translateY(0)',
        outline: 'none',
      }}
    >
      {thumb && (
      // eslint-disable-next-line @next/next/no-img-element -- YouTube and custom thumbnails aren't next/image hosts
      <img
        src={thumb}
        alt=""
        referrerPolicy="no-referrer"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: 'block',
          transition: 'transform var(--dur-slow)',
          transform: hovered ? 'scale(1.04)' : 'scale(1)',
        }}
        loading="lazy"
      />
      )}

      {!thumb && !videoEmbed(media.url) && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', color: 'var(--media-fg)' }}>MEDIA LINK</div>
      )}

      {videoEmbed(media.url) && (
        <div style={{
          position: 'absolute',
          inset: 0,
          background: hovered
            ? 'rgba(var(--scrim-rgb), 0.55)'
            : 'rgba(var(--scrim-rgb), 0.38)',
          transition: 'background var(--dur)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <div style={{
            width: 52,
            height: 52,
            borderRadius: '50%',
            background: hovered ? 'var(--accent)' : 'rgba(var(--ink-rgb), 0.18)',
            border: `2px solid ${hovered ? 'var(--accent)' : 'rgba(255,255,255,0.5)'}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background var(--dur), border-color var(--dur), transform var(--dur)',
            transform: hovered ? 'scale(1.1)' : 'scale(1)',
          }}>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <polygon
                points="5,3 15,9 5,15"
                fill={hovered ? 'var(--bg)' : 'var(--media-fg)'}
              />
            </svg>
          </div>
        </div>
      )}

      {media.title && media.title !== 'YouTube Video' && (
        <div style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          background: 'linear-gradient(transparent, rgba(var(--scrim-rgb), 0.85))',
          padding: '24px 12px 10px',
        }}>
          <div style={{
            fontFamily: 'var(--mono)',
            fontSize: 11,
            letterSpacing: 'var(--caps-track)',
            color: 'var(--fg)',
            opacity: 0.85,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}>
            {media.title}
          </div>
        </div>
      )}
    </div>
  );
}

function FooterLink() {
  return (
    <span style={{
      fontFamily: 'var(--mono)',
      fontSize: 11,
      letterSpacing: 'var(--caps-track)',
      color: 'var(--fg-dim)',
    }}>
      POWERED BY{' '}
      <Link
        href="/auth"
        style={{
          color: 'var(--fg)',
          textDecoration: 'none',
          borderBottom: '1px solid rgba(var(--ink-rgb), 0.15)',
          paddingBottom: 2,
          transition: 'color var(--dur), border-color var(--dur)',
        }}
        onMouseEnter={e => {
          (e.currentTarget as HTMLAnchorElement).style.color = 'var(--accent)';
          (e.currentTarget as HTMLAnchorElement).style.borderColor = 'var(--accent)';
        }}
        onMouseLeave={e => {
          (e.currentTarget as HTMLAnchorElement).style.color = 'var(--fg)';
          (e.currentTarget as HTMLAnchorElement).style.borderColor = 'rgba(var(--ink-rgb), 0.15)';
        }}
      >
        THE CAVERN
      </Link>
      {' · '}
      <Link
        href="/auth"
        style={{
          color: 'var(--fg)',
          textDecoration: 'none',
          borderBottom: '1px solid rgba(var(--ink-rgb), 0.15)',
          paddingBottom: 2,
          transition: 'color var(--dur), border-color var(--dur)',
        }}
        onMouseEnter={e => {
          (e.currentTarget as HTMLAnchorElement).style.color = 'var(--accent)';
          (e.currentTarget as HTMLAnchorElement).style.borderColor = 'var(--accent)';
        }}
        onMouseLeave={e => {
          (e.currentTarget as HTMLAnchorElement).style.color = 'var(--fg)';
          (e.currentTarget as HTMLAnchorElement).style.borderColor = 'rgba(var(--ink-rgb), 0.15)';
        }}
      >
        CREATE YOUR OWN
      </Link>
    </span>
  );
}
