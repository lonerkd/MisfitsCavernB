'use client';

// The light behind a lit page (BACKLOG 3.58, D3; the owner's standing rule for
// every lit page, design-tokens.md §"Lit pages"). The glows sit on a layer far
// bigger than the screen (30% of the screen past every edge) and each one
// finishes fading well inside that layer, so no glow is ever cut by an edge:
// not at the top of the page, not at its foot, not when a phone bounces past
// either end or its address bar resizes the screen. The layer is fixed, so it
// is there wherever the page is scrolled; the darkness (or the paper) is the
// root's own background (`body`, globals.css), never a box the page paints,
// so there is no seam where a painted box ends.
//
// The page puts its content above it (`position: relative; z-index: 1`) and
// paints no background of its own.

import React from 'react';

export interface AmbientLightProps {
  /** The light's colour, any CSS colour. The theme's accent by default. */
  tint?: string;
  /** 0–1: how strong the light reads. 1 is the portfolio's. */
  strength?: number;
}

/** How much of the tint each glow mixes in at full strength (percent). */
const GLOWS = [
  // Over the head of the page, where the name sits.
  { at: '50% 30%', mix: 14, fade: 76 },
  // Low on the left, a warmer echo as the page runs on.
  { at: '14% 74%', mix: 7, fade: 70 },
  // Right of centre, between the two.
  { at: '86% 56%', mix: 5, fade: 68 },
];

/**
 * How far past each edge of the screen the layer runs. `lvh` (the large viewport, the screen with the
 * phone's toolbars hidden) so the layer never shrinks or shifts as the address bar comes and goes.
 */
export const OVERSIZE = { top: '-30lvh', bottom: '-30lvh', left: '-30vw', right: '-30vw' } as const;

export function ambientBackground(tint = 'var(--accent)', strength = 1): string {
  const s = Math.max(0, Math.min(1, strength));
  return GLOWS.map(g =>
    `radial-gradient(closest-side at ${g.at}, color-mix(in srgb, ${tint} ${Math.round(g.mix * s * 10) / 10}%, transparent), transparent ${g.fade}%)`,
  ).join(', ');
}

export default function AmbientLight({ tint, strength }: AmbientLightProps) {
  return (
    <div
      aria-hidden
      data-ambient-light
      style={{
        position: 'fixed',
        ...OVERSIZE,
        zIndex: 0,
        pointerEvents: 'none',
        background: ambientBackground(tint, strength),
      }}
    />
  );
}
