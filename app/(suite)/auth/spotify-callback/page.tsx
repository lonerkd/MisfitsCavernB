'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getAccessToken } from '@/lib/spotify/auth';
import { withTimeout } from '@/lib/supabase/withTimeout';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/Button';
import { useHydrated, useLocationSearch } from '@/lib/hooks/useSearchParam';

export default function SpotifyCallback() {
  const router = useRouter();
  // What Spotify sent back, read from the address once the page is hydrated.
  const search = useLocationSearch();
  const params = new URLSearchParams(search);
  const code = params.get('code');
  const state = params.get('state');
  const denied = params.get('error');
  const hydrated = useHydrated();
  const urlError = !hydrated ? null
    : denied ? (denied === 'access_denied' ? 'Spotify access was declined.' : `Spotify returned an error: ${denied}`)
    : !code ? 'No authorization code found in URL.'
    : null;
  const [exchangeError, setError] = useState<string | null>(null);
  const error = urlError ?? exchangeError;
  // The one-time code and state are consumed on first use; don't run twice.
  const started = useRef(false);

  useEffect(() => {
    if (!code || denied || started.current) return;
    started.current = true;
    withTimeout(getAccessToken(code, state), 15000, 'Spotify token exchange timed out.')
      .then(() => {
        window.dispatchEvent(new Event('spotify-auth-changed'));
        router.push('/studio?tab=library&section=sound&sound=search');
      })
      .catch((err) => {
        console.error('Spotify Auth Error:', err);
        setError(err.message || 'Failed to authenticate with Spotify');
      });
  }, [code, state, denied, router]);

  return (
    <div style={{
      minHeight: '100dvh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--bg)',
      color: 'var(--fg)',
      fontFamily: 'var(--mono)',
      fontSize: 12,
      letterSpacing: 'var(--caps-track)',
      textTransform: 'var(--caps)'
    }}>
      {error ? (
        <div style={{ color: 'var(--accent)', textAlign: 'center' }}>
          <p style={{ marginBottom: 16 }}>Authentication Failed</p>
          <p style={{ fontSize: 11, maxWidth: 400, textTransform: 'none', color: 'var(--fg-dim)' }}>{error}</p>
          <Button onClick={() => router.push('/')} style={{ marginTop: 24 }}>
            Return to Community
          </Button>
        </div>
      ) : (
        <motion.div
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
          style={{ display: 'flex', alignItems: 'center', gap: 12 }}
        >
          <div style={{ width: 12, height: 12, borderRadius: '50%', background: 'var(--success)', boxShadow: '0 0 12px var(--lounge-color)' }} />
          Connecting to Spotify...
        </motion.div>
      )}
    </div>
  );
}
