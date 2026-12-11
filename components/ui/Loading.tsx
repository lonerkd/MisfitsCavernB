'use client';

import React from 'react';
import { PixelLoader } from '@/components/brand/PixelLoader';
import p from './primitives.module.css';

/**
 * The loading system (owner, Dec 11, 2026): one language, defined roles —
 * not one loader everywhere. Full spec: the owner's LOADING-SYSTEM.md.
 *
 * 1. Brand wait   — PixelLoader orbit, route/full surface (app loading.tsx).
 * 2. Skeleton     — content-shaped shimmer, shape known before data.
 * 3. Panel wait   — PanelLoading below: tool/tab chunk, shape unknown.
 * 4. Inline/micro — InlineSpinner / Button isLoading, beside the action.
 * 5. Determinate  — progress bar with real values, never a faked pct.
 * Text-only loading text is the floor inside dense surfaces (LoadingText),
 * never the sole content of a page or panel (SkeletonList / PanelLoading).
 * A blank void while loading is banned. Stepped motion = brand, smooth =
 * machinery; that contrast is the intentional read.
 */

/** Role 3: a panel whose content shape isn't known yet. Replaces the plain
 *  ring spinner alone in a tall void. */
const PANEL_MARK_SIZE = 40;

export function PanelLoading({ label = 'Loading', minHeight = 240 }: {
  /** The surface's own words, e.g. "Loading locations". */
  label?: string;
  minHeight?: number;
}) {
  return (
    <div className={p.panelLoading} style={{ minHeight }} aria-busy="true">
      <PixelLoader variant="twinkle" size={PANEL_MARK_SIZE} label={label} />
      <span className={p.loadingLabel} aria-hidden>{label}…</span>
    </div>
  );
}

/** Role 2 and the text floor live in ./Skeleton (no hooks, no client
 *  boundary, no CSS module) so route loaders and light pages compose them
 *  without pulling the brand mark; role 5 is ./ProgressBar. Import from those
 *  files directly in a page: this barrel brings PixelLoader with it. */
export { Skeleton, SkeletonList, LoadingText } from './Skeleton';
export { ProgressBar, type ProgressTone } from './ProgressBar';

/** Role 4: the micro ring, sized to its line, beside the thing working.
 *  Never alone in a panel — that's PanelLoading. Decorative by default;
 *  pass a label only when nothing nearby names the wait. */
export function InlineSpinner({ label }: { label?: string }) {
  return (
    <span
      className={p.ringSpinner}
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    />
  );
}
