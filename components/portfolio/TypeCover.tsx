'use client';

// A piece's designed cover when it has no picture (BACKLOG 3.58, D1; rules in lib/portfolio/type-cover.ts):
// the title set large in the piece's accent, the mark in a corner, a gradient made from the title. It fills
// the frame it is placed in, and sizes its type to that frame (container units), so the same cover reads on
// a wide lead card, a tall one and a phone's half-width card. Dark in every theme, like a still.

import React from 'react';
import { Mark } from '@/components/brand/Mark';
import { typeCoverOf } from '@/lib/portfolio/type-cover';

export function TypeCover({ title, accent }: { title: string; accent?: string | null }) {
  const cover = typeCoverOf(title, accent);
  return (
    <div
      data-type-cover
      aria-hidden
      style={{
        position: 'absolute', inset: 0, containerType: 'size',
        background: cover.background,
        // The mark draws with the theme's --fg / --bg / --accent: a cover is dark in every theme, so it gets the
        // media colours and the piece's own accent here.
        ['--fg' as string]: 'var(--media-fg)',
        ['--bg' as string]: 'var(--media-bg)',
        ['--accent' as string]: cover.accent,
      }}
    >
      <div style={{
        position: 'absolute', left: '7cqi', right: '7cqi', top: 'max(7cqi, 46px)', bottom: '30cqh', // below the category tag
        display: 'flex', alignItems: 'flex-start',
        fontFamily: 'var(--display)', fontSize: `min(${cover.titleSize}cqi, 38cqh)`, lineHeight: 0.92,
        letterSpacing: '-0.03em', textTransform: 'uppercase', color: cover.accent,
        overflowWrap: 'anywhere', overflow: 'hidden', textWrap: 'balance' as React.CSSProperties['textWrap'],
      }}>
        {title || 'Untitled'}
      </div>
      <div style={{ position: 'absolute', right: 'max(5cqi, 14px)', bottom: 'max(5cqi, 14px)', opacity: 0.85 }}>
        <Mark title="" />
      </div>
    </div>
  );
}
