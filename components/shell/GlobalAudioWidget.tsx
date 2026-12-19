'use client';

import { DUR, EASE_EXPO } from '@/lib/ui/motion';

import React, { useState } from 'react';
import { usePathname } from 'next/navigation';
import { useOnChange } from '@/lib/hooks/useOnChange';
import { motion, AnimatePresence } from 'framer-motion';
import { Disc } from 'lucide-react';
import { MiniPlayer } from './MiniPlayer';
import { useSpotify } from '@/lib/os/SpotifyContext';
import { useCavern } from '@/lib/cavern/CavernContext';
import { useToast } from '@/components/ui/Toast';
import { redirectToSpotifyAuth, SPOTIFY_CONFIGURED, SPOTIFY_SETUP_GUIDANCE } from '@/lib/spotify/auth';
import { useIslandPopover } from '@/lib/island/popover';
import { useIslandSurface } from '@/lib/island/useIslandSurface';
import { useMediaQuery } from '@/lib/hooks/useMediaQuery';
import s from '../island/island.module.css';

/**
 * The Sound button on the island. It is an island button like the others (the shared `.btn` in a `.slot`: same size, shape,
 * stroke, hover, focus ring and open state); something playing shows as the same small dot the project button wears.
 */
export default function GlobalAudioWidget() {
  const { isAuthenticated, isPlaying } = useSpotify();
  const { toast } = useToast();
  const [expanded, setExpanded] = useState(false);
  const cavern = useCavern();
  const { rootRef, buttonRef } = useIslandPopover<HTMLSpanElement>('sound', expanded, () => setExpanded(false));
  // On a phone the player spans the screen above the island, like the bell's panel — anchored to its
  // button it ran off the left edge (the owner's shots, Nov 26, 2026). See NotificationBell's panelFit.
  const landscape = useMediaQuery('(pointer: coarse) and (max-height: 500px)');
  // At 900px and under the deck's strip scrolls sideways and would clip a button-anchored panel.
  const narrowDeck = useMediaQuery('(max-width: 900px)');
  const compact = useIslandSurface() === 'compact-dock' || landscape || narrowDeck;
  // A new page puts the player away, like the bell and the project list: left open, its panel
  // hid with the deck and resurrected over the next page when the deck next opened.
  const pathname = usePathname();
  useOnChange(pathname, () => setExpanded(false));
  const panelFit: React.CSSProperties = compact
    ? { position: 'fixed', left: 12, right: 12, bottom: 'calc(100dvh - var(--island-room, 70dvh) - 14px)', width: 'auto' }
    : { position: 'absolute', bottom: 'calc(100% + 14px)', right: 0, width: 300, maxWidth: 'calc(100vw - 24px)' };

  if (!isAuthenticated) {
    // No client id in this build: the button cannot connect anyone, so it
    // names the missing setup instead of promising a connection.
    const label = SPOTIFY_CONFIGURED ? 'Connect Spotify' : 'Spotify isn’t set up';
    return (
      <span className={s.slot} data-tip={label}>
        <button
          type="button"
          className={s.btn}
          aria-label={label}
          onClick={async () => { if (!SPOTIFY_CONFIGURED) { toast(SPOTIFY_SETUP_GUIDANCE, 'error'); return; } const problem = await redirectToSpotifyAuth(); if (problem) toast(problem, 'error'); }}
        >
          <Disc size={20} strokeWidth={1.5} aria-hidden />
        </button>
      </span>
    );
  }

  const label = isPlaying ? 'Sound, playing' : 'Sound';
  return (
    <span ref={rootRef} className={s.slot} data-tip={label} data-open={expanded}>
      <button
        ref={buttonRef}
        type="button"
        className={s.btn}
        onClick={() => setExpanded(o => !o)}
        aria-haspopup="true"
        aria-expanded={expanded}
        aria-label={label}
      >
        <Disc size={20} strokeWidth={1.5} aria-hidden />
        {isPlaying && <span className={s.pip} style={{ background: 'var(--ok)' }} aria-hidden />}
      </button>
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.95 }}
            transition={{ duration: DUR.base, ease: EASE_EXPO }}
            data-island-popover="sound"
            className="island-popover"
            style={{
              ...panelFit,
              borderRadius: 14,
              overflow: 'hidden auto', maxHeight: 'var(--island-room, 70dvh)', backdropFilter: 'var(--frost, none)', WebkitBackdropFilter: 'var(--frost, none)',
              zIndex: 9000
            }}
          >
            <MiniPlayer onFull={() => { cavern.open(); setExpanded(false); }} onNavigate={() => setExpanded(false)} />
          </motion.div>
        )}
      </AnimatePresence>
    </span>
  );
}
