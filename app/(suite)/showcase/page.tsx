'use client';

// The public showcase (design upgrade Wave 3, rebuilt): work first. Stills
// and frames from productions their makers chose to share, each card leading
// to that project's lookbook. No poster, no particle system praising itself
// above an empty gallery — the gallery is the page, and its loading, error
// and empty states each say what they are.

import React, { useEffect, useState } from 'react';
import { ArrowLeft, Film } from 'lucide-react';
import Link from 'next/link';
import GrainOverlay from '@/components/ui/GrainOverlay';
import PhotoGallery from '@/components/ui/PhotoGallery';
import EmptyState from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { supabase } from '@/lib/supabase/client';
import { showcasePhotos, type ShowcasePhoto } from '@/lib/showcase/feed';

type Feed = { state: 'loading' } | { state: 'error' } | { state: 'ready'; photos: ShowcasePhoto[] };

export default function ShowcasePage() {
  const [feed, setFeed] = useState<Feed>({ state: 'loading' });

  useEffect(() => {
    let live = true;
    supabase.rpc('get_public_showcase', { p_limit: 24 }).then(({ data, error }) => {
      if (!live) return;
      setFeed(error ? { state: 'error' } : { state: 'ready', photos: showcasePhotos(data) });
    });
    return () => { live = false; };
  }, []);

  return (
    <div style={{ background: 'var(--bg)', color: 'var(--fg)', minHeight: '100dvh' }}>
      <GrainOverlay />

      <nav
        style={{
          position: 'sticky',
          top: 0,
          padding: '14px clamp(16px, 4vw, 32px)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
          zIndex: 100,
          background: 'var(--surface)',
          backdropFilter: 'var(--blur-sm)',
          borderBottom: '1px solid rgba(var(--ink-rgb), 0.04)',
        }}
      >
        <Link href="/" style={{ display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', minWidth: 0 }}>
          <ArrowLeft color="var(--fg)" aria-hidden />
          <span style={{ fontFamily: 'var(--display)', fontSize: '1.15rem', letterSpacing: '-0.02em', color: 'var(--fg)' }}>
            THE CAVERN
          </span>
        </Link>
        <Button href="/auth" variant="primary" size="sm">Enter The Cavern</Button>
      </nav>

      <div style={{ maxWidth: 'var(--w-content)', margin: '0 auto', padding: '48px clamp(16px, 4vw, 24px) 96px' }}>
        <header style={{ marginBottom: 40 }}>
          <p style={{ margin: 0, fontFamily: 'var(--mono)', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', color: 'var(--accent)' }}>
            Public showcase
          </p>
          <h1 style={{ margin: '10px 0 0', fontFamily: 'var(--display)', fontSize: 'var(--display-1)', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 0.95 }}>
            Work from the Cavern
          </h1>
          <p style={{ margin: '16px 0 0', maxWidth: '52ch', fontFamily: 'var(--serif)', fontSize: '1.1rem', fontStyle: 'italic', lineHeight: 1.5, color: 'var(--fg-dim)' }}>
            Stills and frames from productions their makers chose to share. Open one to see its lookbook.
          </p>
        </header>

        {feed.state === 'loading' && (
          <div role="status" aria-label="Loading the showcase" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(240px, 100%), 1fr))', gap: 16 }}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} aria-hidden style={{ aspectRatio: '3 / 2', borderRadius: 14, border: '1px solid var(--hairline)', background: 'rgba(var(--ink-rgb), 0.03)' }} />
            ))}
          </div>
        )}

        {feed.state === 'error' && (
          <EmptyState
            icon={<Film aria-hidden />}
            title="The showcase could not load"
            subtitle="Something went wrong reaching the published work. Refresh the page to try again."
          />
        )}

        {feed.state === 'ready' && feed.photos.length === 0 && (
          <EmptyState
            icon={<Film aria-hidden />}
            title="Nothing featured yet"
            subtitle="When a maker makes a project public and publishes its references, the work appears here."
            action={<Button href="/auth" variant="primary">Start your production</Button>}
          />
        )}

        {feed.state === 'ready' && feed.photos.length > 0 && <PhotoGallery photos={feed.photos} />}
      </div>

      <footer style={{ textAlign: 'center', padding: '20px 16px 44px', fontSize: 11, letterSpacing: 'var(--caps-track)', textTransform: 'var(--caps)', fontFamily: 'var(--mono)', color: 'var(--fg-dim)' }}>
        The Cavern · by Misfits Cavern · © 2026 Peter Olowude
      </footer>
    </div>
  );
}
