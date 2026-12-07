'use client';

// One self-tape, played where it is: a stored Library video in a native player, a YouTube / Vimeo / Drive link in its embed,
// any other link as a link out. Shared by the shortlist and the compare view so a tape looks the same in both.

import React from 'react';
import { videoEmbed } from '@/lib/studio/media-kind';
import type { CandidateTape } from '@/lib/supabase/casting';

export function TapePlayer({ tape, who }: { tape: CandidateTape; who: string }) {
  const title = tape.title || 'Untitled';
  if (!tape.url) return <span style={{ fontSize: 11, color: 'var(--fg-dim)' }}>{title} (no link)</span>;
  const embed = tape.kind === 'link' ? videoEmbed(tape.url) : null;
  const frame = { aspectRatio: '16 / 9', borderRadius: 8, overflow: 'hidden', background: 'var(--bg-2)' } as const;
  if (tape.kind === 'video') {
    return (
      <div>
        <div style={frame}>
          <video src={tape.url} controls preload="metadata" playsInline aria-label={`Self-tape: ${title} (${who})`} style={{ width: '100%', height: '100%' }} />
        </div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)', marginTop: 4, overflowWrap: 'anywhere' }}>Tape: {title}</div>
      </div>
    );
  }
  if (embed) {
    return (
      <div>
        <div style={frame}>
          <iframe src={embed.src} title={`Self-tape: ${title} (${who})`} allow="encrypted-media; picture-in-picture; fullscreen" loading="lazy" style={{ width: '100%', height: '100%', border: 0 }} />
        </div>
        <div style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--fg-muted)', marginTop: 4, overflowWrap: 'anywhere' }}>Tape: {title}</div>
      </div>
    );
  }
  return <a href={tape.url} target="_blank" rel="noopener noreferrer" style={{ fontFamily: 'var(--mono)', fontSize: 11, color: 'var(--accent)', overflowWrap: 'anywhere' }}>Tape: {title} ↗</a>;
}
