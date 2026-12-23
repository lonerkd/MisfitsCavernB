'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import s from './scrollingTitle.module.css';

/**
 * The person's reduced-motion preference, read directly: a missing `matchMedia` (a test box, an old
 * webview) means "no preference", never a crash in a component that sits on this many surfaces.
 */
function useReducedMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const read = () => setReduce(mq.matches);
    read();
    mq.addEventListener?.('change', read);
    return () => mq.removeEventListener?.('change', read);
  }, []);
  return reduce;
}

/** How fast the title drifts, in px per second — a read, not a race (Spotify's pace, roughly). */
const PX_PER_SECOND = 30;
/** The scroll out (or back) is 35% of the cycle; the rest is the holds at each end. */
const SCROLL_SHARE = 0.35;
/** A title that only just overflows still gets a calm cycle, never a twitch. */
const MIN_CYCLE_SECONDS = 5;

/**
 * A song title in a slot too narrow for it. When the title fits — or the person prefers reduced
 * motion — it is an ordinary line that ends in an ellipsis like any other. When it overflows, it
 * scrolls the Spotify way: hold, drift until the end shows, hold, come back, so the whole title can
 * be read without a tap. One component for every surface that names the playing song (the island,
 * the deck, the corner player, the cavern, the library), so they all treat a long title alike.
 *
 * The box never changes size: the wrap clips, the line inside it moves. Overflow is measured
 * (scrollWidth against clientWidth) and re-measured when the slot or the title changes size.
 */
export function ScrollingTitle({ text, className, style }: { text: string; className?: string; style?: CSSProperties }) {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const innerRef = useRef<HTMLSpanElement>(null);
  const [shift, setShift] = useState(0);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const wrap = wrapRef.current;
    const inner = innerRef.current;
    if (!wrap || !inner) return;
    const measure = () => setShift(Math.max(0, inner.scrollWidth - wrap.clientWidth));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [text]);

  const scrolling = shift > 0 && !reduceMotion;
  const duration = Math.max(MIN_CYCLE_SECONDS, shift / PX_PER_SECOND / SCROLL_SHARE);

  return (
    <span ref={wrapRef} className={className ? `${s.wrap} ${className}` : s.wrap} style={style} title={text}>
      <span
        ref={innerRef}
        className={scrolling ? `${s.inner} ${s.scrolling}` : s.inner}
        data-scrolling={scrolling || undefined}
        style={scrolling ? ({ '--st-shift': `${-shift}px`, '--st-duration': `${duration}s` } as CSSProperties) : undefined}
      >
        {text}
      </span>
    </span>
  );
}
