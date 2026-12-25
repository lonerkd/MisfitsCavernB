'use client';

import { useLayoutEffect, useRef, useState } from 'react';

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

  // A layout effect, so the timers are cleared inside the commit that ends the wait: one can never fire after it.
  useLayoutEffect(() => {
    if (loading) {
      // Visible after the delay: hold from now, so the render in which the
      // wait ends is already held and never paints the content in between.
      const show = setTimeout(() => { shownAt.current ??= Date.now(); setHolding(true); }, delay);
      // Minimum served while still waiting: nothing left to hold.
      const served = setTimeout(() => setHolding(false), delay + min);
      return () => { clearTimeout(show); clearTimeout(served); };
    }
    const since = shownAt.current;
    // Never showed (finished inside the delay): nothing is held.
    if (since === null) return;
    const t = setTimeout(() => { shownAt.current = null; setHolding(false); }, Math.max(min - (Date.now() - since), 0));
    return () => clearTimeout(t);
  }, [loading, delay, min]);

  return loading || holding;
}
