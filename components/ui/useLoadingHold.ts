'use client';

import { useEffect, useRef, useState } from 'react';

/** When a placeholder starts to show (the CSS fade in globals.css starts at
 *  the same moment, `.skeleton-wait` / `.loading-text`). */
export const LOADING_SHOW_DELAY_MS = 150;
/** Once a placeholder has shown, it stays at least this long, so a wait that
 *  ends just after it appeared doesn't read as a flicker. */
export const LOADING_MIN_DISPLAY_MS = 400;

/**
 * The loading system's timing (BACKLOG 3.68): a wait shorter than `delay`
 * never shows a placeholder (the CSS fade covers that half), and a wait that
 * did show one keeps it for at least `min` ms. Returns whether to render the
 * placeholder: true while `loading`, and for the rest of the minimum after it
 * ends. Use it where the surface itself decides placeholder versus content
 * (`if (hold) return <SkeletonList … />`); a `next/dynamic` loader can't hold.
 */
export function useLoadingHold(
  loading: boolean,
  { delay = LOADING_SHOW_DELAY_MS, min = LOADING_MIN_DISPLAY_MS }: { delay?: number; min?: number } = {},
): boolean {
  const [holding, setHolding] = useState(false);
  const shownAt = useRef<number | null>(null);

  useEffect(() => {
    if (loading) {
      // Became visible after the delay: start the minimum from then.
      const t = setTimeout(() => { shownAt.current = Date.now(); }, delay);
      return () => clearTimeout(t);
    }
    const since = shownAt.current;
    shownAt.current = null;
    // Never showed (finished inside the delay), or already showed long
    // enough: no hold, and a hold left from an earlier wait ends too.
    const left = since === null ? 0 : min - (Date.now() - since);
    const t = setTimeout(() => setHolding(false), Math.max(left, 0));
    if (left > 0) setHolding(true);
    return () => clearTimeout(t);
  }, [loading, delay, min]);

  return loading || holding;
}
