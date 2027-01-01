'use client';

// The house fade, extracted once (suite polish P5) from the two places it
// already lived: DeptWindow's clipped preview dissolving into the surface
// (components/projects/hub/DeptWindow) and the Studio tab list's scroll-edge
// masks (app/(suite)/studio/studio-page.module.css, driven by
// lib/studio/scroll-edges). Everywhere else the suite cut content with
// scissors — line-clamps and overflow:hidden with no dissolve — so a clamped
// block now wears this instead of a hard edge:
//
// - FadeClamp: a block whose height is capped (line-clamp, max-height). The
//   last stretch of text dissolves, but only when the block is actually
//   clipped — a short block that fits keeps its last line solid.
// - useEdgeFades + the .mc-edge-fade rules in app/globals.css: a sideways
//   scroller dissolves on whichever side still hides something, and the fade
//   lifts at the end so the last item settles solid.
//
// The mask treatment (not a painted gradient) is deliberate: it fades the
// content itself, so it stays honest over frosted and themed surfaces where
// a gradient to one guessed surface colour would paint an opaque wedge.

import React, { useCallback, useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import { scrollEdges } from '@/lib/studio/scroll-edges';

/** How much of a sideways scroller dissolves at an edge — the tab list's 36px. */
export const FADE_EDGE_PX = 36;
/** How much of a clamped block's tail dissolves — about one line of body text. */
export const FADE_CLAMP_PX = 20;

/** The clamp fade as a style: solid until the last `fade` px, then gone. */
export function clampFadeMask(fade: number = FADE_CLAMP_PX): CSSProperties {
  const mask = `linear-gradient(to bottom, #000 calc(100% - ${fade}px), transparent)`;
  return { WebkitMaskImage: mask, maskImage: mask };
}

/**
 * Watches a capped block and returns the clamp fade to wear while it is
 * clipped (content taller than the cap). Re-measures as the block resizes,
 * as its contents change, and once the fonts land (metrics move).
 */
export function useClampFade<T extends HTMLElement = HTMLDivElement>(fade: number = FADE_CLAMP_PX) {
  const ref = useRef<T | null>(null);
  const [clipped, setClipped] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setClipped(el.scrollHeight > el.clientHeight + 1);
    // Measuring reads layout; a list of clamped cards that all changed at
    // once would force a reflow per card. Fold every trigger of one frame
    // into a single read.
    let frame = 0;
    let disposed = false;
    const update = () => {
      if (disposed) return;
      if (frame || typeof requestAnimationFrame === 'undefined') { if (!frame) measure(); return; }
      frame = requestAnimationFrame(() => { frame = 0; measure(); });
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(update) : null;
    mo?.observe(el, { childList: true, subtree: true, characterData: true });
    void document.fonts?.ready.then(update);
    return () => {
      disposed = true;
      ro?.disconnect(); mo?.disconnect();
      if (frame && typeof cancelAnimationFrame !== 'undefined') cancelAnimationFrame(frame);
    };
  }, []);
  return { ref, clipped, style: clipped ? clampFadeMask(fade) : EMPTY_STYLE };
}

const EMPTY_STYLE: CSSProperties = {};

type FadeClampProps = {
  as?: 'div' | 'span';
  /** Dissolve size in px; defaults to FADE_CLAMP_PX. */
  fade?: number;
  style?: CSSProperties;
  children?: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, 'style'>;

/**
 * A capped block (line-clamp / max-height + overflow hidden in `style`) whose
 * clipped tail dissolves instead of cutting. Renders exactly the element and
 * styles it is given; the fade joins only while the content overflows.
 */
export function FadeClamp({ as = 'div', fade, style, children, ...rest }: FadeClampProps) {
  const { ref, style: fadeStyle } = useClampFade<HTMLElement>(fade);
  const merged = { ...style, ...fadeStyle };
  if (as === 'span') return <span ref={ref as Ref<HTMLSpanElement>} style={merged} {...rest}>{children}</span>;
  return <div ref={ref as Ref<HTMLDivElement>} style={merged} {...rest}>{children}</div>;
}

/**
 * The tab list's edge wiring, shared: tracks which sides of a sideways
 * scroller still hide something (the scrollEdges math) as the user scrolls,
 * the frame resizes, or the contents change. Spread the answers as
 * data-more-left / data-more-right on the scroller and give it the
 * .mc-edge-fade class (app/globals.css) — or read them directly.
 */
export function useEdgeFades<T extends HTMLElement = HTMLDivElement>() {
  // A callback ref, not an object ref: scrollers that mount late (the Studio
  // tab list waits for a project, a second row waits for its tabs) must still
  // get wired when they appear — an effect-once object ref never saw them,
  // and their right edge cut tabs off with no fade at all.
  const [el, setEl] = useState<T | null>(null);
  const ref = useCallback((node: T | null) => setEl(node), []);
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    if (!el) return;
    const update = () => setEdges((prev) => {
      const next = scrollEdges(el.scrollLeft, el.clientWidth, el.scrollWidth);
      return next.left === prev.left && next.right === prev.right ? prev : next;
    });
    update();
    el.addEventListener('scroll', update, { passive: true });
    // Every trigger that can move an edge without a scroll: the frame resizing, the contents
    // resizing or being replaced (a second tab row whose tabs arrive late), fonts landing
    // (labels widen), and a rotation — visualViewport resize + orientationchange, which a
    // ResizeObserver on the row alone can miss when the row's own box is unchanged but the
    // safe-area insets around it swap sides. The fade must never lie about hidden tabs.
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    for (const child of Array.from(el.children)) ro?.observe(child);
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(() => {
      if (ro) for (const child of Array.from(el.children)) ro.observe(child);
      update();
    }) : null;
    mo?.observe(el, { childList: true, subtree: true, characterData: true });
    void document.fonts?.ready.then(update);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      el.removeEventListener('scroll', update);
      ro?.disconnect(); mo?.disconnect();
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, [el]);
  return { ref, left: edges.left, right: edges.right };
}

/**
 * A sideways scroller wearing the house edge fade, wired: spread nothing,
 * remember nothing. For tab/chip rows that are not the TabStrip (which
 * carries the fade itself). The caller's className/style/role pass through;
 * `mc-edge-fade` and the data-more-* answers are added here.
 */
export function EdgeFadeScroller({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  const { ref, left, right } = useEdgeFades<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className={className ? `mc-edge-fade ${className}` : 'mc-edge-fade'}
      data-more-left={left || undefined}
      data-more-right={right || undefined}
      {...rest}
    >
      {children}
    </div>
  );
}

/**
 * A tall list capped at `maxHeight` that scrolls inside itself, dissolving at
 * the top and/or bottom edge while more sits past it (the vertical sibling of
 * EdgeFadeScroller). A list shorter than the cap shows no fade.
 */
export function VerticalFadeScroller({ maxHeight = '50dvh', style, children, ...rest }: { maxHeight?: CSSProperties['maxHeight'] } & HTMLAttributes<HTMLDivElement>) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const ref = useCallback((node: HTMLDivElement | null) => setEl(node), []);
  const [more, setMore] = useState({ top: false, bottom: false });
  useEffect(() => {
    if (!el) return;
    const update = () => setMore((prev) => {
      const next = { top: el.scrollTop > 2, bottom: el.scrollTop + el.clientHeight < el.scrollHeight - 2 };
      return next.top === prev.top && next.bottom === prev.bottom ? prev : next;
    });
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    const mo = typeof MutationObserver !== 'undefined' ? new MutationObserver(update) : null;
    mo?.observe(el, { childList: true, subtree: true });
    return () => { el.removeEventListener('scroll', update); ro?.disconnect(); mo?.disconnect(); };
  }, [el]);
  const solid = 'black';
  const mask = `linear-gradient(to bottom, ${more.top ? `transparent, ${solid} ${FADE_EDGE_PX}px` : `${solid}, ${solid}`}, ${more.bottom ? `${solid} calc(100% - ${FADE_EDGE_PX}px), transparent` : `${solid}, ${solid}`})`;
  const fade: CSSProperties = more.top || more.bottom ? { WebkitMaskImage: mask, maskImage: mask } : {};
  return (
    <div ref={ref} style={{ maxHeight, overflowY: 'auto', overscrollBehavior: 'contain', ...fade, ...style }} {...rest}>
      {children}
    </div>
  );
}
