'use client';

// Two or three candidates for one role, side by side (wishlist 4.15): every photo at a size you can judge a face by, the reel and
// self-tapes playing inline where it is a YouTube, Vimeo or Drive link, the note and where each stands. Read-only: decisions stay on the
// shortlist cards, so this view cannot drift from them.

import React from 'react';
import { videoEmbed } from '@/lib/studio/media-kind';
import { TapePlayer } from './TapePlayer';
import type { CandidatePhoto, CandidateTape, CastingCandidate, CandidateStatus } from '@/lib/supabase/casting';

const label = (s: CandidateStatus) => (s === 'shortlisted' ? 'Shortlisted' : s === 'callback' ? 'Callback' : 'Passed');

export function CandidateCompare({ character, candidates, photos, tapes = {}, onClose }: {
  character: string;
  candidates: CastingCandidate[];
  photos: Record<string, CandidatePhoto[]>;
  tapes?: Record<string, CandidateTape[]>;
  onClose: () => void;
}) {
  return (
    <section
      aria-label={`Comparing candidates for ${character}`}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}
      style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12, marginBottom: 10, background: 'var(--surface)' }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <div style={{ fontSize: 12, fontWeight: 700 }}>Side by side · {character}</div>
        <button type="button" onClick={onClose} autoFocus style={{ background: 'transparent', border: '1px solid var(--border)', borderRadius: 8, padding: '4px 10px', fontSize: 12, color: 'var(--fg)', cursor: 'pointer' }}>Close compare</button>
      </div>
      {/* On a phone the columns keep their width and this box scrolls sideways; containment stops them widening the panel. */}
      <div style={{ overflowX: 'auto', contain: 'inline-size' }}>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${candidates.length}, minmax(180px, 1fr))`, gap: 10 }}>
        {candidates.map((c) => {
          const embed = videoEmbed(c.reel_url);
          const pics = photos[c.id] ?? [];
          const own = tapes[c.id] ?? [];
          return (
            <article key={c.id} data-testid="compare-column" aria-label={c.name} style={{ display: 'grid', gap: 8, alignContent: 'start', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 6 }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{c.name}</div>
                <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)' }}>{label(c.status)}</div>
              </div>
              {pics.length > 0 ? (
                <div style={{ display: 'grid', gap: 6 }}>
                  {pics.map((ph) => (
                    <div key={ph.media_id} style={{ aspectRatio: '4 / 5', borderRadius: 8, overflow: 'hidden', background: 'var(--bg)', border: '1px solid var(--border)' }}>
                      {ph.url
                        // eslint-disable-next-line @next/next/no-img-element
                        ? <img src={ph.url} alt={ph.title || `Photo of ${c.name}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        : <span style={{ fontSize: 11, color: 'var(--fg-dim)', padding: 6, display: 'block' }}>{ph.title || 'Photo'}</span>}
                    </div>
                  ))}
                </div>
              ) : <div style={{ fontSize: 11, color: 'var(--fg-dim)' }}>No photos yet.</div>}
              {embed ? (
                <div style={{ aspectRatio: '16 / 9', borderRadius: 8, overflow: 'hidden', background: 'var(--bg-2)' }}>
                  <iframe src={embed.src} title={`Reel: ${c.name}`} allow="encrypted-media; picture-in-picture; fullscreen" loading="lazy" style={{ width: '100%', height: '100%', border: 0 }} />
                </div>
              ) : c.reel_url ? (
                <a href={c.reel_url} target="_blank" rel="noopener noreferrer" style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--accent)' }}>Watch reel ↗</a>
              ) : <div style={{ fontSize: 11, color: 'var(--fg-dim)' }}>No reel.</div>}
              {own.map((t) => <div key={t.media_id} data-testid="compare-tape"><TapePlayer tape={t} who={c.name} /></div>)}
              {c.note && <div style={{ fontSize: 12, color: 'var(--fg-muted)', whiteSpace: 'pre-wrap' }}>{c.note}</div>}
            </article>
          );
        })}
      </div>
      </div>
    </section>
  );
}
